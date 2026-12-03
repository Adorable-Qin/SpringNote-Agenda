# 更新日志

## v1.0.19 (2026-12-03)：修复实时编辑快捷键

* 修复笔记和工作计划实时编辑中 Ctrl+X、Shift+Delete 剪切后选区未删除的问题，支持一步撤销。
* 修复查找和替换框中的撤销、重做误改正文的问题，加入 F3、Ctrl+G 及对应的反向结果跳转快捷键。
* 修复任务列表快捷键，新增插入或编辑链接、有序列表和删除线快捷键，并在源码模式中支持同一套 Markdown 格式快捷键。

## v1.0.18 (2026-11-30)：修复回忆书 Gemini 工具调用

* 修复回忆书在调用 Google Gemini（特别是 Gemini 3+ 思考模型）多轮工具调用时，因缺少 `thoughtSignature` 触发 `HTTP 400 Bad Request` 的问题。
* 打通 Rust 桥接、本地对话持久化与多轮历史回传中的 `thoughtSignature` 字段，兼容单次、并行与流式工具调用，以及代理返回的 `thought_signature` 字段名。
* 兼容旧版或跨模型切换留下的无签名历史工具调用记录，在 Gemini 3+ 上自动补充官方跳过校验标记；同时保持 `functionCall` 与 `functionResponse` 的 `id` 一致。
* 补充 Gemini 协议与回忆书多轮工具调用的 Rust / Flutter 自动化测试。

## v1.0.17 (2026-10-23)：实时编辑升级与笔记本修复

* 笔记本和工作计划接入统一的实时 Markdown 编辑器，支持图标工具栏、格式快捷键与源码切换。
* 修复笔记本编辑区空白的问题，恢复笔记编辑、保存及笔记与工作计划之间的切换。
* 改善中文输入、光标定位和撤销重做的稳定性，切换文档前等待输入提交，并隔离各文档的撤销历史。
* 预加载编辑器环境与资源，切换文档时复用编辑器，减少重复加载等待。
* 完善 Windows 构建兼容性和发布前的编辑器资源校验。

## v1.0.16 (2026-10-08)：实时编辑与 AI 双周报

* 工作计划支持实时 Markdown 编辑、格式工具栏、待办勾选、撤销与重做，并以固定标题区分本月总结和下月计划。
* 笔记本新增“经典模式”和“实时编辑”设置，选择自动保存；工作周期设置采用统一的分段控件样式。
* 实时编辑支持方向键跨段落移动、退格删除空段落、阅读状态拖选复制，以及滚动时悬浮的工具栏。
* 修复撤销与重做历史被光标刷新清空、连续退格时退出编辑的问题，避免延迟的文件读取覆盖新输入。
* 选取两份周报后调用智能生成模型分析、去重并整理为双周报，保留来源周报和已有双周报，生成失败时可重试。
* 升级并适配 Markdown 渲染依赖，改善表格、任务列表和行内代码的显示。

## v1.0.14 (2026-10-06)：工作计划与日报联动

* 笔记本新增新建按钮和右键删除菜单，点击当前笔记类型即可切换日报、周报、月报与双周报。
* 新增工作计划栏目，支持按月份查看工作总结与下月计划，并编辑周计划；计划中的日期可自动进入项目日历。
* 设置新增周会与双周会汇报周期，支持选取两份周报合并为双周报。
* 首页完成事项、问题记录和明日计划与当日日报联动，编辑或删除日报后自动刷新。
* 优化工作计划与项目日历按钮样式，并修正笔记类型标签的文字居中。

## v1.0.13 (2026-08-21)：修复项目日历逾期显示

* 修复无年份截止日期在笔记刷新后错误滚动到下一年的问题。
* 新增可点击的“已逾期”记录列表，支持集中查看并处理逾期事项。
* 补充项目日历逾期日期推断与界面交互测试。

## v1.0.12 (2026-08-19)：修复检查更新

* 修复更新源使用 GitHub API 导致限流，改用 Raw GitHub 地址。
* 修复发布构建未正确使用 SpringNote-Agenda 更新地址的问题。

## v1.0.11 (2026-08-19)：兼容推理模型请求参数

* 修复推理模型不接受 `temperature` 参数导致连接测试和对话请求失败的问题。
* 更新 Windows 文件版本信息，显示 SpringNote-Agenda 与 Adorable-Qin。

## v1.0.10 (2026-08-18)：SpringNote-Agenda

* 新增项目日历、日期识别、完成状态和 ISO 周数显示。
* 移除牛马时钟及收益/工时相关内容，清理关于页和项目链接。

## v1.0.9 (2026-08-18)：新增项目日历并移除牛马时钟

### 功能新增

* 新增项目时间管理日历，可扫描笔记中的截止日期、到期日、Due Date 和 Deadline 等标记，并按日期集中显示提醒。
* 日历提醒保留来源笔记与行号信息，方便从项目安排回到原始记录。

### 功能调整

* 移除牛马时钟及桌面组件，包括每日工作时长、日薪、行业、收益和相关设置。
* “关于”页面移除官网与加入 QQ 群入口。

### 开源许可

* 项目许可明确调整为 AGPL-3.0-only，并补充应用与安装器许可证声明。

## v1.0.8 (2026-08-14)：新增回忆书工具编排与 ISO 周支持

### 界面优化

* 优化统计面板年度热力图样式，移除左侧周标签，细化活跃度色阶，并适配窄屏居中展示。
* 优化模型供应商页面分割线透明度。
* 完善官网使用文档，新增全局签说明、回忆书对话与 AI 能力文档，补充英文版本。


### 功能新增

* 新增回忆书工具编排能力：`run_tool_sequence` 支持按顺序执行多个有依赖关系的工具，后续步骤可通过 `$steps[N].字段` 引用前面步骤的结果；`run_tool_batch` 支持并发执行多个相互独立的工具。
* 新增 `resolve_iso_week` 工具，可将 ISO 周标签（如 `2026-W28`）转换为准确的起止日期范围。
* 回忆书用户消息自动追加发送时间戳，模型可直接依据消息时间解析“今天”“昨天”“这周”等相对时间，无需额外调用日期工具。

### 问题修复

* 修复便签页读取剪贴板图片时未等待异步结果的问题。
* 扩展静态分析排除目录，避免对生成的平台构建目录报错。


## v1.0.7 (2026-08-07)：新增全局签与多语言支持

### 界面优化

* 优化设置页面样式。
* 优化首页更多列表样式，移除冗余悬浮提示信息。
* 完善官网使用文档。

### 功能新增

* 新增全局签功能，AI 自动将日报中的待办与问题整理为常驻清单，支持完成、取消、修改和删除，变更可写回当日日报。([#88](https://github.com/Radiant303/SpringNote/issues/88)；感谢 [Radiant303](https://github.com/Radiant303))
* 新增界面多语言支持。
* 新增回忆书对话历史导航。
* 新增周报整理提示词自定义。
* 首页智能生成的 AI 请求改为异步执行，提升响应速度。


## v1.0.6 (2026-07-31)：新增思维导图问答模式

### 界面优化

* 优化回忆书输入框。
* 优化官网样式，完善使用文档。

### 功能新增

* 新增思维导图问答模式，在回忆书输入框的“+”菜单中插入“思维导图”标签后，AI 回答将以放射状思维导图呈现，便签页 Markdown 预览同步支持该格式。
* 新增发送消息快捷键选项，首页和回忆书输入框支持 Enter 发送或 Ctrl/Cmd+Enter 发送。
* 优化便签页编辑与预览切换体验，大文档切换更流畅。
* 优化 Markdown 图片解码方式，按显示尺寸加载以降低内存占用。
* 优化周报、月报生成提示词，统一标题格式。

### 问题修复

* 修复思维导图内存异常驻留的问题。
* 修复回忆书页面存在点击死区的问题。
* 修复移动端首页无法打开官方文档的问题。


## v1.0.5 (2026-07-24)：新增日报周报月报再生成功能

### 界面优化

* 优化便签页编辑器工具栏图标样式和悬停效果。
* 优化便签页提示信息显示，成功类提示改为绿色高亮。
* 优化便签页各类分隔线和标题下方线条样式。
* 优化协议选择下拉框样式。

### 功能新增

* 新增日报、周报和月报再生成功能。([#84](https://github.com/Radiant303/SpringNote/issues/84)；感谢 [Radiant303](https://github.com/Radiant303))
* 回忆书问答新增支持 Gemini 和 Claude 供应商。
* 编辑模型信息新增“补全协议”选项，并适配 Qwen 补全格式。
* 回忆书部分工具结果增加截断字段，模型可判断返回内容是否完整。

### 问题修复

* 修复便签页提示信息未被新消息覆盖的问题。


## v1.0.4 (2026-07-17)：新增首页三栏自定义功能

### 界面优化

* 优化主应用侧边栏、便签类型菜单和便签搜索列表的切换与选中效果。
* 优化首页三栏详情弹窗和模型供应商页面样式。
* 优化部分按钮悬浮提示的显示时机。
* 优化快捷键设置页面，移除与开关功能重复的清除按钮。
* 优化更新图标，完善中文和英文[用户手册](https://radiant303.github.io/SpringNote)。
* 优化项目开发规范，完善开发说明和代码检查规则。([#83](https://github.com/Radiant303/SpringNote/pull/83)；感谢 [liuwanwan1](https://github.com/liuwanwan1))

### 功能新增

* 新增首页三栏自定义功能，支持修改栏目标题和 AI 说明，并可点击栏目查看完整内容。
* 新增回忆书日报、周报和月报关键词搜索工具，优化查询时间工具返回结果。
* AI 回复期间支持继续编辑输入框内容。([#81](https://github.com/Radiant303/SpringNote/issues/81)；感谢 [Radiant303](https://github.com/Radiant303))
* 模型供应商列表支持按供应商名称搜索。
* 优化便签搜索功能，提升关键词检索速度。

### 问题修复

* 修复 Windows 下启动时数据目录可能恢复为默认位置的问题。
* 修复便签搜索结果列表项闪烁的问题。
* 修复添加模型信息页面残留“全局”文本的问题。
* 修复回忆书页面存在冗余提示词的问题。
* 修复windows缺失dll导致无法启动应用的问题。


## v1.0.3 (2026-07-10)：新增深色模式、壁纸与 Markdown 编辑增强

### 界面优化

* 优化便签编辑右上角“已保存”和编辑预测提示的切换显示。([#71](https://github.com/Radiant303/SpringNote/issues/71)；感谢 [Radiant303](https://github.com/Radiant303))
* 优化 Markdown 渲染样式，优化标题、表格、公式、任务列表等内容的显示效果。
* 优化官网样式，完善配置教程。


### 功能新增

* 新增深色模式支持，并适配 Windows/macOS 桌面组件。([#72](https://github.com/Radiant303/SpringNote/pull/72)、[#73](https://github.com/Radiant303/SpringNote/pull/73)；感谢 [jinnian0703](https://github.com/jinnian0703))
* 新增应用和桌面组件壁纸功能，支持默认背景、透明度、模糊和蒙版等配置。([#76](https://github.com/Radiant303/SpringNote/pull/76)；感谢 [lovewanting](https://github.com/lovewanting))
* 新增便签页编辑、分栏和预览模式。
* 新增 Markdown 编辑器语法高亮，支持在设置中开关，默认启用。
* Markdown 渲染中的链接支持点击后使用浏览器打开。
* 快捷键设置支持直接录入组合键，并可重置或清除全局快捷键。
* 新增存储管理功能，可扫描 `notes/images` 中未被便签引用的图片并在确认后清理。

### 问题修复

* 修复便签页自动同步时上传对象漏传的问题。
* 修复回忆书本地降级检索中的工具调用上下文格式不兼容，导致部分模型请求返回 400 的问题。
* 修复 Markdown 渲染中的表格、嵌套方括号和部分链接解析异常。
* 修复桌面组件高频拖动时状态循环、纯色切换异常以及字体缩放下三态控件边界异常的问题。


## v1.0.2 (2026-07-03)：新增WebDav同步功能

### 界面优化

* 优化快捷键设置页面结构，移除重复标题([#54](https://github.com/Radiant303/SpringNote/pull/54); 感谢[jinnian0703](https://github.com/jinnian0703)))
* 优化设置页面样式，增加了对删除提供商的弹窗二次确认。

### 功能新增

* 新增首页图片解析功能，支持 AI 识别图片内容。([#60](https://github.com/Radiant303/SpringNote/pull/60); 感谢 [lxfight](https://github.com/lxfight))
* 新增WebDav同步功能。([#56](https://github.com/Radiant303/SpringNote/pull/56); 感谢[jinnian0703](https://github.com/jinnian0703))
* 新增首页与回忆书快速提交快捷键([#39](https://github.com/Radiant303/SpringNote/pull/39); 感谢[jinnian0703](https://github.com/jinnian0703))
* 支持便签页面插入和预览图片([#41](https://github.com/Radiant303/SpringNote/pull/41); 感谢[jinnian0703](https://github.com/jinnian0703))
* 新增 Windows/macOS 应用内自动更新功能，新增手动更新选项。([#63](https://github.com/Radiant303/SpringNote/pull/63); 感谢 [lxfight](https://github.com/lxfight))
* 为 Windows 桌面小组件增加跨重启位置持久化功能。([#47](https://github.com/Radiant303/SpringNote/issues/47); 感谢 [lxfight](https://github.com/lxfight))
* 新增回忆书页面AI能力配置功能。

### 问题修复

* 修复 Windows 下多次启动未复用已有窗口的问题。([#52](https://github.com/Radiant303/SpringNote/pull/52)；感谢 [jinnian0703](https://github.com/jinnian0703))
* 修复便签页搜索无法匹配完整内容的问题。([#57](https://github.com/Radiant303/SpringNote/issues/57)；感谢 [Radiant303](https://github.com/Radiant303))
* 修复百炼官方 DeepSeek 无法调用工具的问题。([#46](https://github.com/Radiant303/SpringNote/issues/46)；感谢 [Radiant303](https://github.com/Radiant303))
* 修复 AI 调用统计写入可能不完整的问题。([#49](https://github.com/Radiant303/SpringNote/pull/49)；感谢 [lxfight](https://github.com/lxfight))
* 修复启动时配置文件损坏导致应用崩溃的问题。([#51](https://github.com/Radiant303/SpringNote/pull/51)；感谢 [jinnian0703](https://github.com/jinnian0703))
* 修复桌面组件球形模式快速移动时显示异常的问题。([#38](https://github.com/Radiant303/SpringNote/pull/38)；感谢 [lxfight](https://github.com/lxfight))
* 修复跨平台网络权限声明不一致问题。([#62](https://github.com/Radiant303/SpringNote/pull/62)；感谢 [lxfight](https://github.com/lxfight))

## v1.0.1 (2026-06-26)

### 界面优化

* 将设置图标更换为轮廓风格齿轮图标。
* 优化模型选择页面; 支持按提供商分组展示模型。([#17](https://github.com/Radiant303/SpringNote/pull/17); 感谢 [lxfight](https://github.com/lxfight))
* 设置关于页面新增QQ群联系方式。([#20](https://github.com/Radiant303/SpringNote/issues/20); 感谢 [Radiant303](https://github.com/Radiant303))


### 功能新增

* 支持自定义日报整理提示词。([#7](https://github.com/Radiant303/SpringNote/issues/7); 感谢 [Radiant303](https://github.com/Radiant303))
* 支持 OpenAI /responses API。([#15](https://github.com/Radiant303/SpringNote/pull/15); 感谢 [jinnian0703](https://github.com/jinnian0703))
* 支持自定义配置文件存储目录。([#15](https://github.com/Radiant303/SpringNote/pull/15); 感谢 [jinnian0703](https://github.com/jinnian0703))
* 新增默认模型配置功能。([#17](https://github.com/Radiant303/SpringNote/pull/17); 感谢 [lxfight](https://github.com/lxfight))
* 新增附件的文件路径上传功能。([#21](https://github.com/Radiant303/SpringNote/pull/21); 感谢 [lxfight](https://github.com/lxfight))
* 新增组件圆球化样式及记忆组件位置功能。([#27](https://github.com/Radiant303/SpringNote/pull/27); 感谢 [lxfight](https://github.com/lxfight))
* 新增回忆书检索结果最大字符数配置([#29](https://github.com/Radiant303/SpringNote/issues/29); 感谢 [Radiant303](https://github.com/Radiant303))

### 问题修复

* 修复切换日期时日期选择器按钮闪烁的问题。([#6](https://github.com/Radiant303/SpringNote/issues/6); 感谢 [Radiant303](https://github.com/Radiant303))
* 修复日报内容底部显示被截断的问题。([#12](https://github.com/Radiant303/SpringNote/issues/12); 感谢 [Radiant303](https://github.com/Radiant303))
* 修复启用 max 推理强度参数后 GPT 请求异常的问题。([#15](https://github.com/Radiant303/SpringNote/pull/15); 感谢 [jinnian0703](https://github.com/jinnian0703))
* 修复模型选择列表中的冲突问题。([#17](https://github.com/Radiant303/SpringNote/pull/17); 感谢 [lxfight](https://github.com/lxfight))
* 修复打开便签日报页面无法自动生成日报的问题([#28](https://github.com/Radiant303/SpringNote/issues/28); [Radiant303](https://github.com/Radiant303))

### 平台支持

* 新增Mac端支持。([#21](https://github.com/Radiant303/SpringNote/issues/21); 感谢 [lxfight](https://github.com/lxfight))

## v1.0.0 (2026-06-21)

- 实现了更新功能
- 优化了软件默认图标
- 正式版发布
