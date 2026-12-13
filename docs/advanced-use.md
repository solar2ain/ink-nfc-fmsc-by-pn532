# 进阶使用

[中文](advanced-use.md) | [English](advanced-use.en.md)

## 连接与屏幕选择

示例中的 `COMxx` 是 Windows 串口占位符，请替换为 `python -m ink_nfc_fmsc ports` 输出的实际串口名称；macOS 和 Linux 使用相应的设备路径。

`probe` 只读驱动板身份和访问状态，不认证、不改配置、不传图。`prepare` 仅生成本地预览，不打开串口。

默认先读 D1，再匹配已存图像布局；不指定 `--screen` 时，唯一匹配即可继续。多个候选必须用 `--screen` 确认，或用 `--ic SSD1683 --resolution 400x300 --color bwr` 筛选。`--screen` 和自定义配方默认都只选择图像格式，不写 DA/DB；`--use-stored-driver` 仍可显式声明保留。D1 不能读取完整驱动，也不能确认实体屏幕。

仅 `--overwrite-driver` 允许覆盖，且必须显式指定 `--screen` 或 `--profile-file`。配置不匹配时默认在认证和传图前停止；`--yes` 不能授权覆盖，只用于跳过手动确认。不能只改变分辨率来适配未知屏幕。

默认 `--board auto` 依次尝试 `26`、`52`、`7A`、`7D`，再核对驱动板信息。华为Nova墨水屏手机壳NFC驱动板可用 `--board huawei` 限定；标准唤醒 FMSC 驱动板保留 `--board iphone` 兼容参数。

## 图像处理

提供 16 种图像算法和七种预设，使用 `algorithms` 查看名称。`--strength` 调整抖动强度，`--heavy-ink` 增强深色，`--contrast` 调整对比度。

`--scale` 控制缩放，`--pan-x`、`--pan-y` 调整裁剪位置，`--mirror-x`、`--mirror-y` 控制镜像。`--rotation` 可选 `auto`、`0`、`90`、`180`、`270`。`--fit` 默认 `crop`，也可选 `stretch`。

建议先通过 `prepare` 检查预览，再执行传图刷新。

## 时序与传输

| 参数 | 默认值 | 用途 |
|---|---|---|
| `--precharge-ms` | 1000 | 连接后充能等待 |
| `--packet-delay-ms` | 0 | 图片包之间的间隔 |
| `--pre-refresh-ms` | 0 | 刷新指令前等待 |
| `--first-de-delay-ms` | 0 | 首次查询状态前等待 |
| `--de-hz` | 9 | 状态查询目标频率，实际受通信耗时限制 |
| `--rf-timeout-ms` | 1000 | 射频交换等待时间 |
| `--d4-timeout` | 8 | 刷新指令回包期限，单位秒，不是刷新时长 |
| `--de-timeout` | E6 三款 40，其余 5 | 单次 DE 状态查询回包期限（秒），范围 2..60；包含 WTX 延时 |
| `--timeout` | 按屏幕设置 | 刷新观察时间上限，单位秒 |

单次 DE 查询超过期限或通信中断时停止本次操作，不自动重发 D4。收到 WTX 时会显示等待进度并记录延时请求；WTX 不会重置单次查询期限。

默认 D3 + LZO 压缩传输。`--no-compress` 等同于 `--transport d2`，两者不能同时使用。`--transport auto` 使用配方指定路径。`--compression literal` 仍是 D3 编码，不是 D2 原始传输。

压缩不能扩容。驱动板未声明 D3 支持时会在写入前停止，不自动改用 D2。D2 每个图槽最多 64000 bytes；A0/A1 整帧及分段配方不能使用 D2。

## A0 / A1 分段刷新

```sh
python -m ink_nfc_fmsc send picture.png --screen huawei-a1 --overwrite-driver --board iphone --passes two --port COMxx
```

`--passes auto` 按容量预算选择；`full` 要求整帧，`two` 分两段，`first`、`second` 单独刷新某一段。每段复用图槽 0，原始数据为 52992 bytes；第一段失败时停止后续操作。

分段不保证降低峰值功耗，也不保证另一段画面保持不变。最后保存的是末段配置与图片，此时 `refresh` 仅重刷已存的一段。

默认保守预算：标准唤醒驱动板为 80000 bytes，华为驱动板为 200000 bytes。它不是自动测出的物理容量；提高 `--capacity` 不会扩容。其他主控没有通用分段方案。

## 配置与安全

部分 A0 屏用普通 A0 格式会左右半屏对调（非镜像）。此时可手动选 A0.1 图像排列，不写 DA/DB：

```sh
python -m ink_nfc_fmsc send-test --screen huawei-a0 --data-format a0.1 --use-stored-driver --port COMxx
```

A0.1 先交换逻辑图像的左右两半，再使用原有 A0 交错排列。D1 不能区分 A0 与 A0.1；参见 [对应的问题报告](https://github.com/solar2ain/ink-nfc-fmsc-by-pn532/issues/4)和 [A0X 上游讨论](https://github.com/ZhaoGY-N/huawei-nfc-eink-android-app/pull/9)。

默认始终保留已存驱动，不写 DB/DA；指定屏幕也不会自动允许覆盖。现有配置和实际屏幕必须一致；无法唯一匹配时停止，可手动指定或按主控、分辨率和颜色筛选。`--data-format linear` 仅用于保留已有 A0 驱动时的布局对照，不能识别 A0/A1；默认 `native` 使用原生行映射。保留驱动不能与分段配置混用，也不会恢复已被覆盖的原厂驱动。分段必须显式添加 `--overwrite-driver`，最后会保留半屏配方，而非原厂配方。

`--uid` 可锁定驱动板。`--pin` 仅提供自己已知的华为 PIN，不猜测或连续重试。`--profile-file` 导入完整配方属于进阶操作，使用者需确认配方和接线。

`screens --json --details` 可导出配方；`id` 是规范名称，`recipe_id` 是内部配方编号，不是屏幕选择名称。应重新导出当前版本的配方，不依赖旧版内部字段。

六色屏核对第 16 脚及外围电路后，添加 `--confirm-e6-wiring`。其他屏幕不能直接套用六色接线或 A0/A1 的分段方案。
