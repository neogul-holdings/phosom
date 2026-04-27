package in.ouor.phosom.config;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import in.ouor.phosom.security.JwtService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import javax.crypto.spec.SecretKeySpec;
import java.util.Base64;
import java.util.List;

/**
 * HTTP security pipeline.
 *
 * <ul>
 *   <li>Stateless — no sessions, no CSRF (API is bearer-token only).
 *   <li>Public: {@code GET /api/frames/**} (except {@code /api/frames/mine}),
 *       {@code POST /api/frames/{id}/download}, and {@code /api/auth/**}.
 *   <li>Everything else requires a valid self-issued JWT access token.
 *   <li>HMAC (HS256) signing. The secret is base64-encoded in config;
 *       decoded bytes must be >= 32 for HS256 security.
 * </ul>
 */
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, CorsProperties corsProperties) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsSource(corsProperties)))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers("/api/auth/**").permitAll()
                        // /mine is scoped to the caller — must come before the
                        // broad /api/frames/** permitAll so it stays protected.
                        .requestMatchers(HttpMethod.GET, "/api/frames/mine").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/frames/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/frames/*/download").permitAll()
                        .anyRequest().authenticated()
                )
                .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> {}));
        return http.build();
    }

    /**
     * Decoder used by the resource-server filter to authenticate API
     * requests. Rejects tokens whose {@code typ} claim is not
     * {@code access} so refresh tokens cannot be replayed against
     * protected endpoints. Refresh-token decoding is handled inside
     * {@link JwtService} with a separate validator chain.
     */
    @Bean
    public JwtDecoder jwtDecoder(JwtProperties props) {
        var key = new SecretKeySpec(Base64.getDecoder().decode(props.secret()), "HmacSHA256");
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        OAuth2TokenValidator<Jwt> accessOnly = jwt -> JwtService.TYPE_ACCESS.equals(jwt.getClaimAsString(JwtService.TYPE_CLAIM))
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Not an access token", null));
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefault(), accessOnly));
        return decoder;
    }

    @Bean
    public JwtEncoder jwtEncoder(JwtProperties props) {
        var key = new SecretKeySpec(Base64.getDecoder().decode(props.secret()), "HmacSHA256");
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    private UrlBasedCorsConfigurationSource corsSource(CorsProperties props) {
        var cfg = new CorsConfiguration();
        var origins = props.origins();
        if (!origins.isEmpty()) {
            cfg.setAllowedOrigins(origins);
            cfg.setAllowedMethods(List.of("GET", "POST", "PATCH", "DELETE", "OPTIONS"));
            cfg.setAllowedHeaders(List.of("*"));
            cfg.setAllowCredentials(true);
        }
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }
}
