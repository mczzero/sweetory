/**
 * 真机调试时手机不能用 127.0.0.1（它指向手机自身），这里使用电脑的 WLAN 局域网 IPv4。
 * 当前地址由电脑的 WLAN 网卡取得；更换 Wi-Fi/热点后需同步更新。
 * 微信开发者工具中已通过 project.config.json 的 urlCheck:false 允许本地 HTTP 调试。
 */
module.exports = {
  API_BASE: 'http://192.168.236.6:9100',
}
