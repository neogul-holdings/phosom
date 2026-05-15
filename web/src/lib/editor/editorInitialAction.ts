/** 탐색 등에서 에디터 진입 시 스티커 업로드 흐름 구분 */
export type EditorStickerUploadInitialAction =
  | "sticker-upload"
  | "sticker-upload:remove-bg"
  | "sticker-upload:normal";

export type EditorInitialAction = EditorStickerUploadInitialAction | null;
