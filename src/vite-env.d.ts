/// <reference types="vite/client" />

declare module 'upng-js' {
  const UPNG: {
    encode(imgs: ArrayBuffer[], w: number, h: number, cnum: number, dels?: number[]): ArrayBuffer;
    decode(buff: ArrayBuffer): unknown;
    toRGBA8(out: unknown): ArrayBuffer[];
  };
  export default UPNG;
}

declare module 'utif2' {
  interface IfdEntry {
    width: number;
    height: number;
  }
  const UTIF: {
    decode(buffer: ArrayBuffer): IfdEntry[];
    decodeImage(buffer: ArrayBuffer, ifd: IfdEntry): void;
    toRGBA8(ifd: IfdEntry): Uint8Array;
  };
  export default UTIF;
}

declare module 'gifsicle-wasm-browser' {
  interface GifsicleRunOptions {
    input: Array<{ file: File | Blob | string; name: string }>;
    command: string[];
  }
  const gifsicle: {
    run(options: GifsicleRunOptions): Promise<File[]>;
  };
  export default gifsicle;
}
