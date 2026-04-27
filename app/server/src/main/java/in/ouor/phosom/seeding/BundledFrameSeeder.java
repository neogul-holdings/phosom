package in.ouor.phosom.seeding;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ouor.phosom.domain.Frame;
import in.ouor.phosom.domain.User;
import in.ouor.phosom.repository.FrameRepository;
import in.ouor.phosom.repository.UserRepository;
import in.ouor.phosom.service.FrameStorageKeys;
import in.ouor.phosom.storage.R2Storage;
import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * On startup, ensure the {@code @phosom} bot user exists and owns the
 * bundled content presets that ship with the app. Idempotent: each
 * seed entry has a deterministic UUID (derived from its slug) so a
 * second boot becomes a no-op and re-publishing an unpublished seed is
 * a conscious operator action, not a drift on restart.
 *
 * <p>R2 upload + row insert are done only when the frame row is
 * missing. If the row exists but the R2 object is gone (e.g. a fresh
 * bucket against an existing DB), we re-upload so the system stays
 * consistent.
 */
@Component
public class BundledFrameSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(BundledFrameSeeder.class);

    /** Namespace for slug → UUID derivation. Changing this breaks idempotency across deploys. */
    private static final String UUID_NAMESPACE = "phosom-seed:";

    /** Bot account identity. {@code googleSub} stays null so nobody can sign in as @phosom. */
    private static final String BOT_EMAIL = "bot@phosom.ouor.in";
    private static final String BOT_NAME = "@phosom";

    /**
     * The bundled content catalog. Width/height are parsed from each
     * preset's {@code frame.json} canvas op so the seeder doesn't drift
     * from the preset file.
     */
    private static final List<Seed> SEEDS = List.of(
            new Seed("comic-3cut", "3컷 만화", "세 컷으로 이어 붙이는 만화 프레임."),
            new Seed("comic-2cut", "2컷 만화", "두 컷 구성의 만화 프레임."),
            new Seed("jp-drivers-license", "일본 운전면허증", "일본 운전면허증 스타일 프레임."),
            new Seed("pepe-sweat", "페페 땀", "페페 땀 밈 프레임."),
            new Seed("polaroid-portrait", "폴라로이드 초상", "세로 폴라로이드 인물 프레임.")
    );

    private final UserRepository users;
    private final FrameRepository frames;
    private final R2Storage storage;
    private final EntityManager em;
    private final ObjectMapper mapper = new ObjectMapper();

    public BundledFrameSeeder(UserRepository users, FrameRepository frames, R2Storage storage, EntityManager em) {
        this.users = users;
        this.frames = frames;
        this.storage = storage;
        this.em = em;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        User bot = ensureBotUser();
        for (Seed seed : SEEDS) {
            try {
                seedOne(bot, seed);
            } catch (Exception e) {
                // A single broken seed shouldn't break app startup — log and move on.
                log.error("Failed to seed frame '{}': {}", seed.slug, e.getMessage(), e);
            }
        }
    }

    private User ensureBotUser() {
        return users.findByEmail(BOT_EMAIL).orElseGet(() -> {
            log.info("Creating @phosom bot user ({})", BOT_EMAIL);
            return users.save(User.builder()
                    .email(BOT_EMAIL)
                    .name(BOT_NAME)
                    .googleSub(null)
                    .build());
        });
    }

    private void seedOne(User bot, Seed seed) throws IOException {
        UUID id = deterministicId(seed.slug);
        String presetKey = FrameStorageKeys.presetKey(id);
        String thumbKey = FrameStorageKeys.thumbnailKey(id);

        boolean rowExists = frames.existsById(id);
        boolean presetInStorage = storage.exists(presetKey);
        boolean thumbInStorage = storage.exists(thumbKey);
        if (rowExists && presetInStorage && thumbInStorage) {
            return; // Already seeded.
        }

        byte[] presetBytes = readResource("seed/content/" + seed.slug + ".frame.preset");
        byte[] thumbBytes = readResource("seed/content/" + seed.slug + ".png");
        Dimensions dims = parseDimensions(presetBytes);

        if (!presetInStorage) {
            storage.putBytes(presetKey, presetBytes, "application/octet-stream");
        }
        if (!thumbInStorage) {
            storage.putBytes(thumbKey, thumbBytes, "image/png");
        }

        if (!rowExists) {
            log.info("Seeding frame '{}' ({}x{}) as {}", seed.slug, dims.width, dims.height, id);
            // persist() instead of save() because save() on a
            // @GeneratedValue entity with a pre-assigned id is
            // interpreted as merge — which tries an UPDATE and fails
            // with StaleObjectStateException when no row exists yet.
            em.persist(Frame.builder()
                    .id(id)
                    .owner(bot)
                    .name(seed.displayName)
                    .description(seed.description)
                    .presetObjectKey(presetKey)
                    .thumbnailObjectKey(thumbKey)
                    .width(dims.width)
                    .height(dims.height)
                    .build());
        }
    }

    private static UUID deterministicId(String slug) {
        return UUID.nameUUIDFromBytes((UUID_NAMESPACE + slug).getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] readResource(String path) throws IOException {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            in.transferTo(out);
            return out.toByteArray();
        }
    }

    /** Dig the canvas op out of frame.json inside the preset zip. */
    private Dimensions parseDimensions(byte[] presetZipBytes) throws IOException {
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(presetZipBytes))) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                if (!"frame.json".equals(entry.getName())) continue;
                JsonNode root = mapper.readTree(zip);
                for (JsonNode op : root.path("operations")) {
                    if ("createCanvas".equals(op.path("op").asText())) {
                        return new Dimensions(op.path("width").asInt(), op.path("height").asInt());
                    }
                }
            }
        }
        throw new IOException("createCanvas op not found in bundled preset");
    }

    private record Seed(String slug, String displayName, String description) {}
    private record Dimensions(int width, int height) {}
}
