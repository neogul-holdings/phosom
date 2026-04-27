package in.ouor.phosom.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cloudflare R2 (S3-compatible) credentials and bucket layout.
 *
 * {@code publicBaseUrl} is optional: when set (e.g. when the bucket is
 * served via a custom domain like {@code https://cdn.phosom.ouor.in})
 * the API returns direct URLs for thumbnails; otherwise it returns
 * presigned GET URLs. Preset files are always presigned so access
 * can be revoked.
 */
@ConfigurationProperties(prefix = "phosom.r2")
public record R2Properties(
        String accountId,
        String accessKeyId,
        String secretAccessKey,
        String bucket,
        String publicBaseUrl
) {
    /** R2 S3-compatible endpoint — the account id is embedded in the host. */
    public String endpoint() {
        return "https://" + accountId + ".r2.cloudflarestorage.com";
    }
}
