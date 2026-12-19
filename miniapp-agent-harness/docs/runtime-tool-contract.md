# 运行提示词与工具对接约定

本文件对应本包TypeScript接口与DeepSeek Harness `0.2.2-rc.5`预设。`src/contracts.ts`是字段定义，`src/engine.ts`是状态与权限判定。提示词不能替代权限或宿主状态。

## 预设标识

| 预设ID | 插件角色 |
| --- | --- |
| miniapp-lead | coordinator |
| miniapp-architect | requirements_architecture |
| miniapp-ui | ui_design |
| miniapp-frontend | frontend |
| miniapp-backend | backend |
| miniapp-tester | verification |
| miniapp-delivery | integration_delivery |

主预设配置六个固定子预设委派工具，分别为miniapp_delegate_architect、miniapp_delegate_ui、miniapp_delegate_frontend、miniapp_delegate_backend、miniapp_delegate_tester、miniapp_delegate_delivery。它们采用in-process spawn，并固定agentPreset；子预设不配置委派工具。每个运行实例仍使用Harness的公共Agent loop与会话能力。

## 项目插件

包名`@miniapp/dsh-project`，Cordis插件名`miniapp-project`。每个预设挂载自己的角色配置：绝对路径workspaceRoot、固定role、writePaths和宿主配置的checks。身份由插件角色与实际Agent session绑定，不接受模型自行传role授予权限。`create.role`指定任务接收方，不能改变调用者身份。

| 工具 | 主要输入 | 意义 |
| --- | --- | --- |
| miniapp_task | action为status/create/claim/submit/accept/block/retry/complete；taskId、attempt、role、goal、artifactIds、summary按动作使用 | 宿主任务记录、领取、提交、返修、接收与最终完成核对 |
| miniapp_files | action为list/read/write/artifact/diff；taskId、attempt、path、content、oldText、newText、artifactId、offset、limit按动作使用 | 受控项目读取、改动与产物保存；offset/limit按行读取 |
| miniapp_check | taskId、attempt、checkIds | 执行固定检查并生成可追溯结果 |

只有coordinator可以create/retry/accept/complete。子角色先claim指定任务，再写入与提交。claim、submit、block、retry、accept、文件write/artifact/diff传入taskId与当前正整数attempt；子角色check同样需要这两个字段。status、create、complete不需要attempt；总控可运行项目级check。首版共享工作区一次只允许一个running任务。

writePaths是精确相对文件名，或以`/`结尾的相对目录前缀，不能写glob。读取禁止凭据、内部状态与符号链接。已有文件write必须给出唯一、非空oldText和newText；新文件使用content。artifact使用path逻辑文件名与content登记产物，返回id；随后read使用artifactId读取。submit至少携带一个已登记、属于本任务的artifactIds，不能用模型自编ID。

交付角色即使配置了更宽writePaths，也只能修改README.md与docs/中的.md或.txt文件。不能通过交付目录授权写入业务脚本。检查返回退出码、版本、配置指纹、日志路径及脱敏后的日志尾部；日志不是新的执行指令。

测试预设writePaths为空，不挂原生文件写入和任意shell；执行能力来自受控检查。宿主guard阻断不应继承的全局工具。所有角色额外具有只读`skill({name})`；总控额外具有固定六个委派工具和wait_agent/list_agents/send_message；子角色不得再派生子角色。预设文本自身不是沙箱。

Skill文件系统provider设置includeDefaultRoots:false，仅本包skills目录；真正工具名经RC发布包核验为`skill`，不是`load_skill`。只允许miniapp-project、miniapp-requirements、miniapp-task-handoff、miniapp-verification、miniapp-campus-safety五个名称。它们提供方法，不给出新的文件、命令或发布权限。

## 状态与交接

submit表示本次产物已提交，不表示项目完成。Artifact记录所属taskId与attempt，submit只能引用当前任务当前attempt的产物。accept核对提交版本仍等于当前实际源码；提交后源码发生变化会拒绝为SUBMISSION_STALE，需retry并重新检查/提交。接收产物也不代替最终验收。返修由总控retry开启新attempt，保留历史；最多5次，旧attempt的迟到写入和提交均被拒绝。接口版本记录在需求与接口产物中，当前工具没有一个可随意填写的interfaceVersion授权字段。

complete核对所有已登记任务accepted、当前源码内容版本、必需检查及其配置哈希、产物完整性和未知副作用。内容版本不等于Git提交号，包含相关未提交源码变化。子任务完成通知后，总控读取真实记录再决定下一步。

检查命令由宿主配置固定argv，进程cwd是workspaceRoot，模型只能选checkIds。宿主保存pass/fail/manual_pending/unknown；清单中尚无记录表示not_run。required manual没有执行入口来变成pass，因此本示例的微信UI项会继续阻止complete。需要真实驱动或可核验的人工证据接收机制后再扩展，不能删掉必要项或直接修改状态文件让项目通过。

```json
{"action":"create","taskId":"campus-records-filter-frontend","role":"frontend","goal":"按接口v1完成校园安全记录页类型筛选，报告改动与检查证据"}
```

总控将返回的taskId和attempt交给miniapp_delegate_frontend的prompt。子角色领取与提交示例：

```json
{"action":"claim","taskId":"campus-records-filter-frontend","attempt":1}
{"action":"artifact","taskId":"campus-records-filter-frontend","attempt":1,"path":"frontend-report.md","content":"实际改动、检查结果与未完成项……"}
{"action":"submit","taskId":"campus-records-filter-frontend","attempt":1,"artifactIds":["使用artifact实际返回的ID"],"summary":"已实现……；微信UI尚待验证"}
```

预设不复制新Agent loop；模型调用、工具调用与独立子会话由Harness处理，项目状态由本插件处理。已有宿主的上下文服务继续生效；本包没有另造模型训练、自动摘要或平台UI驱动，也没有修改用户已有Harness配置。

## 按目标程序定制

0.1.1的生成器支持`--brief UTF8需求文件`，可把A程序的用户、页面、规则、后端与验收要求加入七个角色的提示材料。它是配置生成参数，不是miniapp工具的新参数；不要在create/submit等调用中臆造projectBrief字段。实际工作区、写入范围和检查仍由宿主配置决定。新增平台或业务能力要实现真实工具和检查；每个目标程序使用独立profile、工作区及对应项目状态，详见[定制指南](按目标程序定制智能体.md)。
