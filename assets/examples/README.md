# 示例图片

[中文](README.md) | [English](README.en.md)

`mountain-journey-400x300.png` 是 400×300 黑白红示例图，可用于检查布局、方向与颜色。文件保持原始像素，不包含驱动程序。

浏览器版内置两幅新插画，可在示例图库中切换，也可直接通过 CLI 发送：

| 文件 | 作品 | 主题 |
|---|---|---|
| `mountain-sea.png` | 山海相逢 | 山海之间，一叶远航；黑白线条与红日、金色云层 |
| `light-and-distance.png` | 灯下远方 | 书页、灯光与窗外山形；适合观察六色转换 |

两幅图片由内置图像生成工具生成，用作本项目示例素材；不是色彩校准图。转换后效果取决于屏幕颜色与抖动设置。提示词与来源见 [artwork.json](artwork.json)。

命令中的 `COMxx` 是 Windows 串口占位符，请替换为 `python -m ink_nfc_fmsc ports` 输出的实际串口名称；macOS 和 Linux 使用相应的设备路径。

```sh
python -m ink_nfc_fmsc send assets/examples/mountain-sea.png --screen SSD1683-400x300-BWR --port COMxx
```
