package in.ouor.phosom.security;

/**
 * Verified claims extracted from a Google ID token. Only the fields
 * the app actually persists / displays are pulled through.
 */
public record GoogleIdentity(
        String sub,
        String email,
        String name,
        String picture
) {}
