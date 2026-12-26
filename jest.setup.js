const { TextEncoder, TextDecoder } = require('node:util');
const streamWeb = require('node:stream/web');
const Enzyme = require('enzyme');
const AdapterModule = require('@belzile/enzyme-adapter-react-19');

process.env.SUPPRESS_JEST_WARNINGS = 'true';

const Adapter = AdapterModule.default || AdapterModule;

if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder;
}
if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = TextDecoder;
}
// The edge-runtime fetch primitives need these stream globals when loaded.
if (typeof global.TextEncoderStream === 'undefined') {
  global.TextEncoderStream = class TextEncoderStream {};
}
if (typeof global.TextDecoderStream === 'undefined') {
  global.TextDecoderStream = class TextDecoderStream {};
}
if (typeof global.ReadableStream === 'undefined') {
  global.ReadableStream = streamWeb.ReadableStream;
}
if (typeof global.WritableStream === 'undefined') {
  global.WritableStream = streamWeb.WritableStream;
}
if (typeof global.TransformStream === 'undefined') {
  global.TransformStream = streamWeb.TransformStream;
}
if (typeof global.ByteLengthQueuingStrategy === 'undefined') {
  global.ByteLengthQueuingStrategy = streamWeb.ByteLengthQueuingStrategy;
}
if (typeof global.CountQueuingStrategy === 'undefined') {
  global.CountQueuingStrategy = streamWeb.CountQueuingStrategy;
}
if (typeof global.CompressionStream === 'undefined') {
  global.CompressionStream = class CompressionStream {};
}
if (typeof global.DecompressionStream === 'undefined') {
  global.DecompressionStream = class DecompressionStream {};
}
if (typeof global.BroadcastChannel === 'undefined') {
  global.BroadcastChannel = class BroadcastChannel {};
}
if (typeof global.MessageChannel === 'undefined') {
  global.MessageChannel = class MessageChannel {};
}
if (typeof global.MessagePort === 'undefined') {
  global.MessagePort = class MessagePort {};
}

if (typeof global.structuredClone === 'undefined') {
  global.structuredClone = (value) => JSON.parse(JSON.stringify(value));
}

// Next.js Route Handlers depend on the WHATWG Fetch API globals, which jsdom
// does not provide. Expose Node's implementations instead.
if (typeof globalThis.Request === 'undefined') {
  const undici = require('next/dist/compiled/@edge-runtime/primitives');
  globalThis.Request = globalThis.Request || undici.Request;
  globalThis.Response = globalThis.Response || undici.Response;
  globalThis.Headers = globalThis.Headers || undici.Headers;
  globalThis.FormData = globalThis.FormData || undici.FormData;
  globalThis.File = globalThis.File || undici.File;
  globalThis.Blob = globalThis.Blob || undici.Blob;
  globalThis.ReadableStream = globalThis.ReadableStream || undici.ReadableStream;
}

// jsdom does not implement scroll/scrollTo/scrollIntoView or matchMedia.
if (typeof window !== 'undefined') {
  // jsdom's File/Blob do not implement arrayBuffer()/text().
  if (typeof Blob !== 'undefined' && !Blob.prototype.arrayBuffer) {
    Blob.prototype.arrayBuffer = function arrayBuffer() {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    };
  }
  if (typeof Blob !== 'undefined' && !Blob.prototype.text) {
    Blob.prototype.text = function text() {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    };
  }
  Element.prototype.scrollTo = Element.prototype.scrollTo || function scrollTo() {};
  Element.prototype.scroll = Element.prototype.scroll || function scroll() {};
  Element.prototype.scrollIntoView =
    Element.prototype.scrollIntoView || function scrollIntoView() {};
  if (!window.matchMedia) {
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }
}

Enzyme.configure({ adapter: new Adapter() });
