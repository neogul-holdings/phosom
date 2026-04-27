package in.ouor.phosom.storage;

import in.ouor.phosom.config.R2Properties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.net.URI;

/**
 * Wires the AWS SDK v2 S3 client against the R2 endpoint. R2 expects
 * region "auto"; credentials are static from properties. Presigner
 * shares the same configuration so presigned URLs are issued with
 * the R2 account's signing domain.
 */
@Configuration
public class R2Config {

    @Bean
    public S3Client s3Client(R2Properties props) {
        return S3Client.builder()
                .region(Region.of("auto"))
                .endpointOverride(URI.create(props.endpoint()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(props.accessKeyId(), props.secretAccessKey())))
                .build();
    }

    @Bean
    public S3Presigner s3Presigner(R2Properties props) {
        return S3Presigner.builder()
                .region(Region.of("auto"))
                .endpointOverride(URI.create(props.endpoint()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(props.accessKeyId(), props.secretAccessKey())))
                .build();
    }
}
