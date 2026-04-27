package in.ouor.phosom.storage;

import in.ouor.phosom.config.R2Properties;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;

/**
 * Thin wrapper over the S3 client for the operations the API needs:
 * presigned uploads, presigned downloads, public URL resolution,
 * existence checks, and hard deletes.
 */
@Service
public class R2Storage {

    private final S3Client s3;
    private final S3Presigner presigner;
    private final R2Properties props;

    public R2Storage(S3Client s3, S3Presigner presigner, R2Properties props) {
        this.s3 = s3;
        this.presigner = presigner;
        this.props = props;
    }

    /** Presigned PUT — client uploads directly to R2. */
    public String presignPut(String key, String contentType, Duration ttl) {
        var put = PutObjectRequest.builder()
                .bucket(props.bucket())
                .key(key)
                .contentType(contentType)
                .build();
        var req = PutObjectPresignRequest.builder()
                .signatureDuration(ttl)
                .putObjectRequest(put)
                .build();
        return presigner.presignPutObject(req).url().toString();
    }

    /** Presigned GET — short-lived download URL. Used for preset files. */
    public String presignGet(String key, Duration ttl) {
        var get = GetObjectRequest.builder()
                .bucket(props.bucket())
                .key(key)
                .build();
        var req = GetObjectPresignRequest.builder()
                .signatureDuration(ttl)
                .getObjectRequest(get)
                .build();
        return presigner.presignGetObject(req).url().toString();
    }

    /**
     * Return a URL suitable for public display. If the bucket is served
     * via a custom domain (phosom.r2.public-base-url) we use that; otherwise
     * we fall back to a presigned GET. Primarily used for thumbnails.
     */
    public String publicOrPresignedUrl(String key, Duration ttl) {
        if (props.publicBaseUrl() != null && !props.publicBaseUrl().isBlank()) {
            String base = props.publicBaseUrl().endsWith("/")
                    ? props.publicBaseUrl().substring(0, props.publicBaseUrl().length() - 1)
                    : props.publicBaseUrl();
            return base + "/" + key;
        }
        return presignGet(key, ttl);
    }

    public boolean exists(String key) {
        try {
            s3.headObject(HeadObjectRequest.builder().bucket(props.bucket()).key(key).build());
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        }
    }

    public void delete(String key) {
        s3.deleteObject(DeleteObjectRequest.builder().bucket(props.bucket()).key(key).build());
    }

    /**
     * Upload raw bytes synchronously. Used by the @phosom seeder to push
     * bundled content preset files/thumbnails during startup.
     */
    public void putBytes(String key, byte[] content, String contentType) {
        var put = PutObjectRequest.builder()
                .bucket(props.bucket())
                .key(key)
                .contentType(contentType)
                .build();
        s3.putObject(put, software.amazon.awssdk.core.sync.RequestBody.fromBytes(content));
    }
}
