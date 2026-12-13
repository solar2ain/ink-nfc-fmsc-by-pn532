# 示例图片

[中文](README.md) | [English](README.en.md)

`mountain-journey-400x300.png` 是 400×300 黑白红示例图，可用于检查布局、方向与颜色。文件保持原始像素，不包含驱动程序。

浏览器版内置两幅新插画，可在示例图库中切换，也可直接通过 CLI 发送：

| 文件 | 作品 | 主题 |
|---|---|---|
| `mountain-sea.png` | 山海相逢 | 山海之间，一叶远航；黑白线条与红日、金色云层 |
| `light-and-distance.png` | 灯下远方 | 书页、灯光与窗外山形；适合观察六色转换 |

两幅图片由内置图像生成工具生成，用作本项目示例素材；不是色彩校准图。转换后效果取决于屏幕颜色与抖动设置。提示词与来源见 [artwork.json](artwork.json)。

## 原生色示例

`samples/` 提供 18 张可直接选用的 PNG：三色（黑白红）、四色（黑白黄红）、六色各有以下尺寸，图片中包含对应色系的全部原生颜色。

| 横向图片尺寸 | 用途 |
|---|---|
| 400×300 | 常见三色、四色屏 |
| 768×552 | 华为 A0/A1 图像格式；传输时自动旋转为 552×768 |
| 250×128 | 原生 128×250 的长条屏 |
| 240×240 | Osptek 1.54 E6 |
| 400×400 | Osptek 1.69 E6 |
| 720×480 | Osptek 3.7 E6，原生 480×720 |

文件名为 `色系-宽x高.png`，例如 `samples/bwry-768x552.png`。四色主题为“秋日山径”，三色主题为“山海相逢”，六色主题为“灯下远方”。这些是图像素材，不包含屏幕驱动，也不能据此确定实体屏幕。

WebUI 按所选屏幕的颜色和尺寸切换内置示例；多个 D1 候选具有相同颜色和尺寸时，可先更新预览，但仍须确认型号后才能传图。用户上传的图片与已绘制内容不会被自动示例替换。

重新生成示例：`python tools/build_sample_images.py`；然后运行 `python tools/build_webui.py` 打包离线页面。

命令中的 `COMxx` 是 Windows 串口占位符，请替换为 `python -m ink_nfc_fmsc ports` 输出的实际串口名称；macOS 和 Linux 使用相应的设备路径。

```sh
python -m ink_nfc_fmsc send assets/examples/mountain-sea.png --screen SSD1683-400x300-BWR --port COMxx
```
