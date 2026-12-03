// lib/image/compress.ts
// ============================================
// クライアント側画像圧縮
// 長辺1280px、JPEG品質80でリサイズ（OCR精度十分 + Storageコスト削減）
// ============================================

export async function compressImage(
  file: File,
  maxSize: number = 1280,
  quality: number = 0.8,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = () => {
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;

        // 長辺をmaxSizeに制限
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context not available"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // JPEG base64 で出力（data:image/jpeg;base64, のプレフィックスを除去）
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const base64 = dataUrl.split(",")[1];
        resolve(base64);
      };

      img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
      img.src = reader.result as string;
    };

    reader.onerror = () =>
      reject(new Error("ファイルの読み込みに失敗しました"));
    reader.readAsDataURL(file);
  });
}
