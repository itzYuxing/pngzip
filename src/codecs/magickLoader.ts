import type { IMagickImage } from '@imagemagick/magick-wasm';

let magickReady: Promise<typeof import('@imagemagick/magick-wasm')> | null = null;

export async function getMagick(): Promise<typeof import('@imagemagick/magick-wasm')> {
  if (!magickReady) {
    magickReady = (async () => {
      const [magickMod, wasmUrlMod] = await Promise.all([
        import('@imagemagick/magick-wasm'),
        import('@imagemagick/magick-wasm/magick.wasm?url'),
      ]);
      const res = await fetch(wasmUrlMod.default);
      if (!res.ok) {
        throw new Error(`无法加载 ImageMagick WASM (${res.status})`);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      await magickMod.initializeImageMagick(bytes);
      return magickMod;
    })();
  }
  return magickReady;
}

export async function decodeWithMagick(bytes: Uint8Array): Promise<{
  imageData: ImageData;
  width: number;
  height: number;
}> {
  const { ImageMagick } = await getMagick();
  return new Promise((resolve, reject) => {
    try {
      ImageMagick.read(bytes, (image: IMagickImage) => {
        try {
          image.autoOrient();
          const width = image.width;
          const height = image.height;
          if (width <= 0 || height <= 0) {
            reject(new Error('ImageMagick 解码得到无效尺寸'));
            return;
          }
          const rgba = new Uint8ClampedArray(width * height * 4);
          image.getPixels((pixels) => {
            const raw = pixels.toByteArray(0, 0, width, height, 'RGBA');
            if (!raw) {
              reject(new Error('无法读取 ImageMagick RGBA 像素'));
              return;
            }
            rgba.set(raw);
          });
          resolve({
            imageData: new ImageData(rgba, width, height),
            width,
            height,
          });
        } catch (err) {
          reject(err);
        }
      });
    } catch (err) {
      reject(err);
    }
  });
}

export async function encodeWithMagick(
  imageData: ImageData,
  targetFormat: 'tiff' | 'gif',
): Promise<Uint8Array> {
  const { ImageMagick, MagickFormat, MagickReadSettings, CompressionMethod } =
    await getMagick();

  const settings = new MagickReadSettings();
  settings.width = imageData.width;
  settings.height = imageData.height;
  settings.format = MagickFormat.Rgba;
  settings.depth = 8;

  const rawBytes = new Uint8Array(
    imageData.data.buffer,
    imageData.data.byteOffset,
    imageData.data.byteLength,
  );

  return new Promise((resolve, reject) => {
    try {
      ImageMagick.read(rawBytes, settings, (image: IMagickImage) => {
        try {
          if (targetFormat === 'tiff') {
            image.settings.compression = CompressionMethod.Zip;
            image.write(MagickFormat.Tiff, (data) => {
              resolve(new Uint8Array(data));
            });
          } else {
            image.write(MagickFormat.Gif, (data) => {
              resolve(new Uint8Array(data));
            });
          }
        } catch (err) {
          reject(err);
        }
      });
    } catch (err) {
      reject(err);
    }
  });
}
