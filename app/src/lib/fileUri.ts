// Branded type for URIs that expo-file-system / ImageManipulator can
// read as a local file. The historical bug we hit was passing the
// resource-name URI of a bundled Android drawable into
// `new File(uri).bytes()`, which throws "URI is not absolute" deep
// inside the JNI layer. The brand pulls that contract up to the type
// system so functions that hit the filesystem cannot be called with
// an arbitrary string.

declare const fileUriBrand: unique symbol;

/** A URI that has been validated as readable by expo-file-system. */
export type FileUri = string & { readonly [fileUriBrand]: true };

/** True for URIs expo-file-system can read as a file. */
export function isFileUri(uri: string | undefined | null): uri is string {
  if (!uri) return false;
  return uri.startsWith('file:') || uri.startsWith('content:') || uri.startsWith('/');
}

/** Brand a string after validating it looks file-readable. Throws otherwise. */
export function asFileUri(uri: string): FileUri {
  if (!isFileUri(uri)) {
    throw new Error(`Not a readable file URI: ${JSON.stringify(uri)}`);
  }
  return uri as FileUri;
}
