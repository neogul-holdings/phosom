package in.ouor.phosom.service;

import java.util.UUID;

/**
 * Canonical R2 object key layout. We reuse the frame id as the key
 * suffix so the upload flow doesn't need a copy-and-rename step — the
 * presigned PUT URL issued at {@code /upload-urls} targets the same
 * key the row will reference at {@code /frames}.
 */
public final class FrameStorageKeys {

    private FrameStorageKeys() {}

    public static String presetKey(UUID id) {
        return "frames/" + id + ".frame.preset";
    }

    public static String thumbnailKey(UUID id) {
        return "frames/" + id + ".png";
    }
}
