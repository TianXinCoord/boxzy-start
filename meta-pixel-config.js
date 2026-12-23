// Meta Pixel (Facebook Pixel) configuration.
// 申请完 Meta Events Manager 的 Web Dataset 后，将 15~16 位纯数字 Pixel ID 填到下方 pixelId。
// pixelId 留空时不会初始化 fbq，也不会产生报错或脏数据。
window.BOXZY_META_PIXEL = {
  pixelId: '',
  // 本地 127.0.0.1 / localhost 调试时设为 true 才会真正加载 fbevents.js 并上报。
  enableOnLocalhost: false
};
