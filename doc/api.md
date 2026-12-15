| 属性 | 类型 | 默认值 | 说明 |
|----|----|-----|----|
| value | object | - | 受控 Schema |
| defaultValue | object | - | 非受控初始 Schema |
| onChange | function(schema) | - | Schema 变更回调 |
| showPreview | boolean | true | 是否显示右侧预览 |
| className | string | - | 根节点类名 |
| formProps | object | {} | 透传给预览区 Form / FormSteps 的属性 |
| renderModal | function(props) | - | 自定义编辑弹窗渲染，透传给内部 FormModal（同 super-select / form-info） |
| extraToolbar | ReactNode \| function({ schema }) | - | 追加在「添加模块」与设置按钮后面的自定义按钮区 |
| languages | { value, label }[] | - | Schema 文案支持的语言，首项为基础语言；不传为单语言输入（见「多语言文案」） |

```js
<FormCreator
  value={schema}
  onChange={setSchema}
  extraToolbar={
    <Button size="small" onClick={() => {}}>复制 Schema</Button>
  }
/>

// 需要读当前 Schema 时用函数
<FormCreator extraToolbar={({ schema }) => <Button size="small">导出</Button>} />
```

### SchemaRenderer

传入 Schema 直接渲染可填写表单（运行时，不经过编辑器）。示例见「Schema 直接渲染表单」。

| 属性 | 类型 | 默认值 | 说明 |
|----|----|-----|----|
| schema | object | - | 表单 Schema |
| formProps | object | {} | 透传给内部 `Form`（如 `onSubmit`、`data`） |
| preview | boolean | false | 预览态（字段预览行为） |
| className | string | - | 根 Form 类名 |
| bodyClassName | string | - | 字段区域（`.schema-body`）额外 className，便于外部改样式 |
| footerClassName | string | - | Footer 操作区（`.schema-actions`）额外 className |
| buttonFooter | boolean | false | 为 true 时用 `@kne/button-group` 的 `ButtonFooter` 包裹 Footer（移动端贴底）；默认关闭 |
| buttonFooterProps | object | - | 透传给 `ButtonFooter`（如 `placement`、`target`、`className`） |
| children | ReactNode | - | 追加到表单内容与操作区之间 |
| showActions | boolean | true | 是否展示提交/重置操作区（默认开启，可不传） |
| languages | { value, label }[] | - | 多语言文案回退顺序，同 FormCreator；不传按 `zh-CN` → `en-US` |
| actions | ReactNode \| false | - | 自定义操作区；不传则按 Schema `actions` / 默认居中「提交/重置」；`false` 隐藏 |
| showSubmit | boolean | - | 仅控制**表单底部**提交按钮；不传则读 `schema.actions.showSubmit`（默认 true）。不影响 Steps 内最后一步提交（由模块 `showLastSubmit` 控制） |
| showReset | boolean | - | 覆盖 Schema；不传则读 `schema.actions.showReset`（默认 true） |
| submitText | string | - | 覆盖 Schema；不传则读 `schema.actions.submitText` 或「提交」 |
| resetText | string | - | 覆盖 Schema；不传则读 `schema.actions.resetText` 或「重置」 |
| submitButtonProps | object | - | 与 Schema 合并后透传给 `SubmitButton` |
| resetButtonProps | object | - | 与 Schema 合并后透传给 `ResetButton` |

```js
import { SchemaRenderer } from '@kne/form-creator';

// 默认居中提交 / 重置
<SchemaRenderer schema={schema} formProps={{ onSubmit: console.log }} />

// 定制文案与按钮属性
<SchemaRenderer
  schema={schema}
  submitText="保存"
  resetText="清空"
  submitButtonProps={{ size: 'large' }}
  formProps={{ onSubmit: console.log }}
/>

// 完全自定义操作区
<SchemaRenderer schema={schema} actions={<MyButtons />} />

// 不显示操作按钮
<SchemaRenderer schema={schema} showActions={false} />
// 或
<SchemaRenderer schema={schema} actions={false} />

// 字段区 / Footer 自定义 className；移动端 Footer 贴底（默认关闭）
<SchemaRenderer
  schema={schema}
  bodyClassName="my-form-fields"
  footerClassName="my-form-footer"
  buttonFooter
  buttonFooterProps={{ placement: 'bottom' }}
  formProps={{ onSubmit: console.log }}
/>
```

### SchemaRendererInner

只渲染 Schema 区块内容，**不包外层 Form**，便于放入业务已有 `Form` 内。操作区相关 props 与 `SchemaRenderer` 相同。

| 属性 | 类型 | 默认值 | 说明 |
|----|----|-----|----|
| schema | object | - | 表单 Schema |
| preview | boolean | false | 预览态 |
| className | string | - | 包在表单区块外层的 className（可选） |
| children | ReactNode | - | 追加内容 |
| showActions | boolean | true | 是否展示提交/重置操作区（默认开启，可不传） |
| languages | { value, label }[] | - | 多语言文案回退顺序，同 FormCreator；不传按 `zh-CN` → `en-US` |
| actions / showSubmit / showReset / submitText / resetText / \*ButtonProps | - | - | 同 SchemaRenderer |
| bodyClassName / footerClassName / buttonFooter / buttonFooterProps | - | - | 同 SchemaRenderer |

```js
import { SchemaRendererInner } from '@kne/form-creator';
import { Form, SubmitButton } from '@kne/form-info';

<Form onSubmit={console.log}>
  <SchemaRendererInner schema={schema} />
</Form>

// 不展示按钮区，自行放按钮
<Form onSubmit={console.log}>
  <SchemaRendererInner schema={schema} showActions={false} />
  <SubmitButton>提交</SubmitButton>
</Form>
```

### SchemaContent

按搭建 Schema 的分组结构展示**已提交数据**（只读）。字段展示形态由各填写项 `valueSchema` 的 `type` / `format` / `display` 决定（boolean → 是/否，enum → 选项文案，日期按 `format`，对象按 `display`）。可用 `formatDisplayValue` 覆盖。布局与 FormInfo 相同，使用 `@kne/info-page` 的 Part + Content。示例见「按 Schema 展示提交数据」。

| 属性 | 类型 | 默认值 | 说明 |
|----|----|-----|----|
| schema | object | - | 搭建 Schema |
| data | object | - | 提交数据；为 `null` / `undefined` 时展示空状态 |
| className | string | - | 根节点类名 |
| empty | ReactNode | - | 自定义空状态；不传则用默认 Empty |
| languages | { value, label }[] | - | 多语言文案回退顺序，同 FormCreator；不传按 `zh-CN` → `en-US` |

`SchemaContentInner` 只渲染分组内容，**不包**外层 `InfoPage`，便于放入业务已有详情页。

```js
import { SchemaContent, SchemaContentInner } from '@kne/form-creator';

<SchemaContent schema={schema} data={submitData} />

<InfoPage>
  <SchemaContentInner schema={schema} data={submitData} />
</InfoPage>
```

### Schema 结构

```js
// LocaleText = string | { [language: string]: string }，如 { 'zh-CN': '姓名', 'en-US': 'Name' }，title / label 等展示文案均可用（见「多语言文案」）
{
  actions?: {
    showSubmit?: boolean,   // 默认 true
    showReset?: boolean,    // 默认 true
    showCancel?: boolean,   // 默认 false（可选取消按钮）
    submitText?: LocaleText,    // 空则用「提交」
    resetText?: LocaleText,     // 空则用「重置」
    cancelText?: LocaleText,    // 空则用「取消」
    align?: 'center' | 'start' | 'end', // 默认 center
    gap?: number,           // 按钮间距，默认 16
    submitButtonProps?: object,
    resetButtonProps?: object,
    cancelButtonProps?: object
  },
  blocks: [{
    id: string,
    kind: 'formInfo' | 'list' | 'tableList' | 'editableList' | 'multiField' | 'matrixScale' | 'object' | 'choice' | 'steps',
    title?, subtitle?, column?, gap?, bordered?, important?,
    name?, label?, addText?, addPosition?, maxLength?, minLength?, fieldType?, showLastSubmit?,
    layout?, rowTitle?, rule?, rows?, columns?, // matrixScale
    mode?, selectorName?, selectorInData?, discriminator?,
    stepsStyle?: 'default' | 'focus', // steps 导航样式，默认 default
    list?: [{ id, type, name, label, tips?, description?, rule?, block?, hidden?, locked?, visibleWhen?, props? }],
    itemBlocks?: Block[], // list / editableList：列表项内子模块
    blocks?: Block[], // formInfo / object：子模块
    options?: [{ id, title, list?, blocks?: Block[] }] | [{ label, value }], // choice 选项 或 matrixScale 量表选项
    items?: [{ id, title, column, list: [...], blocks?: Block[] }] // steps 专用
  }]
}
```

`actions` 由 FormCreator 顶部「添加模块」旁的设置按钮弹窗配置，写入 Schema；`SchemaRenderer` 会读取并渲染居中操作按钮（组件 props 可覆盖 Schema）。设置按钮后面可用 `extraToolbar` 追加自定义按钮。

字段 `locked: true` 为固定填写项：编辑器中不可编辑、删除或移动，其他字段也不能与其交换位置；包含锁定字段的模块、步骤、选项不可删除、不可移动。渲染与提交不受影响。工具方法 `isFieldLocked(field)`、`blockHasLockedField(block)` 可用于业务侧判断。

### 条件显示（visibleWhen）

字段可配置 `visibleWhen`，表单中其他字段的值满足条件时才显示该字段（编辑弹窗「条件显示」中配置）：

```js
{
  name: 'rejectReason',
  label: '不通过原因',
  rule: 'REQ',
  visibleWhen: {
    logic: 'and', // 'and' 全部满足 | 'or' 满足任一，缺省 and
    conditions: [{ field: 'recommendation', operator: 'eq', value: 'reject' }]
  }
}
```

| operator | 含义 | value |
|----------|------|-------|
| `eq` / `neq` | 等于 / 不等于 | 单值 |
| `in` | 属于其一 | 数组 |
| `includesAny` | 多选值包含任一 | 数组 |
| `empty` / `notEmpty` | 为空 / 不为空（`undefined`、`null`、`''`、`[]` 视为空） | 无 |
| `gt` / `gte` / `lt` / `lte` | 数值比较，非数字视为不满足 | 数字 |
| `regex` | 正则匹配；值为数组时任一项匹配即满足 | 正则源码（不含 `/`），可加 `flags`（仅 `i` `m` `s` `u`） |

规则：

- `field` 为提交数据中的路径，object 模块内字段带前缀，如 `contact.phone`
- 不满足条件的字段不渲染、不参与校验，已填的值会被清空；`SchemaContent` 按数据同样隐藏
- 列表类模块（list / tableList / editableList / multiField / matrixScale）内的字段既不能配置条件，也不能作为触发字段
- 条件引用的字段不存在、位于列表类模块内或正则无效时，该条件被忽略（编辑器显示「条件失效」）；全部条件失效时字段照常显示
- 编辑器会拦截循环依赖；触发字段改名时自动同步引用
- `schemaToDataSchema` 中条件字段不进入 `required`，并在 `description` 中附加条件说明
- 工具方法：`evaluateVisibleWhen(visibleWhen, formData, knownNames?)`、`evaluateCondition(condition, formData)`、`collectConditionFields(schema)`、`findConditionCycle(schema)`、`renameConditionReferences(schema, oldPath, newPath)`

顶层模块渲染时会自动挂上 `InfoPage.partRootClassName`，嵌入外层 FormInfo Part 时标题从一级重新起算；模块内再嵌套仍为二级胶囊。
### 多语言文案

Schema 内的展示文案既可以是字符串，也可以是按语言区分的对象：`{ 'zh-CN': '姓名', 'en-US': 'Name' }`。`SchemaRenderer` / `SchemaRendererInner` / `SchemaContent` 渲染前按当前 `locale` 解析：字符串（旧格式）不论语言原样显示；多语言对象先取当前语言，取不到按 `languages` 顺序回退（未传 `languages` 时为 `zh-CN` → `en-US`），都没有内容为空。

| 支持多语言的位置 | 说明 |
|------|------|
| 字段 | label、tips、description、props.placeholder、props.options[].label / description、Switch 的 checkedChildren / unCheckedChildren |
| 模块 | title、subtitle、label、addText；tableList 列 title；choice 选项 title；steps 步骤 title；matrixScale 的 rowTitle、rows[].label、options[].label、columns[].label |
| actions | submitText、resetText、cancelText |

支持哪些语言由调用方通过 `languages` 决定，组件不内置语言列表：

```jsx
const languages = [
  { value: 'zh-CN', label: '中文' },
  { value: 'en-US', label: 'English' }
];

<FormCreator languages={languages} value={schema} onChange={setSchema} />
<SchemaRenderer languages={languages} schema={schema} />
```

FormCreator 不传 `languages` 时为单语言输入（与改造前一致，存字符串）；传入后每种语言一栏输入，首项为基础语言：只填基础语言时存为字符串（与旧 Schema 兼容），填了其它语言才存为对象；选项值联动时取基础语言文案。数据标识（`name`、选项 `value`）与语言无关。

| 方法 / 组件 | 参数 | 返回值 | 说明 |
|------|------|------|------|
| localizeSchema | (schema, locale, languages?) | object | 深度解析多语言文案，返回新对象，不修改原 Schema |
| resolveLocaleText | (value, locale, languages?) | string | 解析单个文案；非多语言对象原样返回 |
| isLocaleText | (value) | boolean | 是否为多语言文案对象 |
| hasLocaleText | (value) | boolean | 文案（字符串或多语言）是否有内容 |
| LocaleInput / LocaleTextArea | 同 react-form-antd 字段，另可传 languages | - | 多语言文案表单字段 |
| LocaleTextControl | value, onChange, placeholder, multiline, compact, languages | - | 非表单场景的多语言输入控件 |
| LocaleTextProvider | languages, children | - | 给内部的 LocaleInput / LocaleTextControl 统一下发 languages（FormCreator 已内置） |

`SchemaRenderer` 创建表单时按当前 `locale` 传入表单级 `rules`，让内置 `TEL` / `EMAIL` / `LEN` 的错误提示随语言切换（`@kne/react-form` 内置提示为中文）；业务通过 `preset` 覆盖了同名规则时不替换，`formProps.rules` 优先级最高。`SchemaRendererInner` 嵌在外部表单中，规则由外部表单决定。

`schemaToDataSchema(schema, { locale, languages })` 与 `formatFieldDisplayValue(field, value, { formatMessage, locale, languages })` 也接受 `locale` / `languages`，回退规则同上。

### 区块类型

| kind | 说明 | 主要参数 |
|------|------|----------|
| formInfo | 表单信息区块 | title, subtitle, column, gap, bordered, list, **blocks** |
| list | 动态列表 | name, title, important, bordered, maxLength, list, **itemBlocks** |
| tableList | 表格列表 | name, title, bordered, maxLength, list（不支持子模块） |
| editableList | 行内编辑列表（`@kne/form-info` EditableList）：每条只读摘要展示，点击编辑后单独表单填写、保存写回；父表单只注册一个字段，数据量大不卡顿 | name, title, column（编辑态列数）, bordered, addText, **addPosition**（`bottom` 底部追加 \| `top` 标题右侧插入首项 \| `both`，默认 `bottom`）, minLength, maxLength, list, **itemBlocks** |
| object | 对象分组 | name, title, column, gap, bordered, list（字段名渲染为 `name.field`）, **blocks** |
| choice | 选项分支 | title, **mode**(`single`\|`multiple`), **minLength** / **maxLength**（仅多选：最少/最多选几项）, selectorName, selectorInData, options[{ title, list, **blocks** }] |
| multiField | 同类型多值 | name, label, fieldType, addText（不支持子模块） |
| matrixScale | 矩阵量表（`@kne/form-info` MatrixScale）：每行共用同一 `fieldType` | name, title, **rowTitle**, **rowTitleWidth**, fieldType（默认 RadioGroup）, **layout**（由 fieldType 与 columns 自动推断，无需配置：RadioGroup/CheckboxGroup → `options`；其他类型有 columns → `columns`，否则 `field`）, rule（如 `REQ`）, **rows**`[{ label, name }]`, **options** / **columns**（可带 `width` / `span` / `min`，对齐 table-view）；不支持子模块 |
| steps | 步骤表单 | title, subtitle, bordered, showLastSubmit（最后一步是否显示提交按钮，默认 true；与外层 `showSubmit` 无关；兼容旧字段 `autoStep` / `advanceOnSubmit`；内嵌提交按钮为圆角）, stepsStyle（`default` 完整步骤条 / `focus` 突出当前步骤标题与分段进度）, items[{ title, column, list, **blocks** }] |

`choice`：顶部同一条选项 UI；`single` 只挂载当前选项内容，`multiple` 平铺所有选中项。多选时可配置 `minLength` / `maxLength` 限制最少、最多选择几个（提交时校验；达到上限后未选项禁用）。JSON Schema 的 oneOf/anyOf 可分别映射为 `mode: 'single'/'multiple'`。`allOf` 无需独立 kind，展开为多个 sibling blocks 即可。

兼容旧版：若仅有顶层 `list` 且无 `blocks`，会自动迁移为一个 `formInfo` 区块。

### 字段类型

基础：Input、TextArea、TagInput、InputNumber、Switch、Checkbox、DatePicker、Rate、Slider  
选择：Select、Cascader、TreeSelect、RadioGroup、CheckboxGroup、RadioGroupOther、CheckboxGroupOther、SuperSelect、SuperSelectPlus

`TagInput` 值为 `string[]`，基于 `@kne/react-form-antd@>=4.1.15`（回车/空格分词添加标签）。

`RadioGroup` / `CheckboxGroup` / `RadioGroupOther` / `CheckboxGroupOther` 的 `props` 额外支持（透传 `@kne/react-form-antd@>=4.1.14`）：

| 属性 | 类型 | 说明 |
|------|------|------|
| inline | boolean | 编辑器侧「横向排列」；渲染时若未开 `block` 且 `inline=false`，沿用纵向兜底 |
| modern | boolean | 新版序号色块样式 |
| block | boolean | 块级纵向占满选项 |
| indexType | `'letter'\|'number'\|'check'` | 仅 `modern` 时生效；默认字母 |
| otherOption | `{ label?, value? }` | 仅 Other：自定义「其他」选项文案/值（默认 value=`other`） |
| otherProps | object | 仅 Other：选中「其他」后 TextArea 的 props（如 `placeholder`） |

Other 字段提交值为 `{ value, other? }`（单选 `value` 为字符串，多选为数组）。

### 工具方法

- `createBlock(kind)` / `createStep()` / `createChoiceOption()` / `normalizeSchema(schema)`
- `schemaToDataSchema(schema)` 根据搭建 Schema 生成**提交数据**的 JSON Schema（见下节）
- `SchemaContent` / `SchemaContentInner` 按 Schema + 字段 `valueSchema` 只读展示提交数据
- `preset({ rules, fields })` 一次注册扩展规则与填写项（推荐）
- `parseRuleString(rule)` / `buildRuleString(config)` 校验规则字符串解析/组装

### schemaToDataSchema

将搭建 Schema 转为描述表单提交数据形状的 JSON Schema（`type: 'object'`）。

```js
import { schemaToDataSchema } from '@kne/form-creator';

const dataSchema = schemaToDataSchema(schema);
// dataSchema.properties / required / oneOf|anyOf（choice）
```

| 搭建块 | 提交数据形状 |
|--------|----------------|
| formInfo | 字段摊平进当前 object |
| object | `properties[name]` = nested object（字段名为相对 name） |
| list / tableList / editableList | `properties[name]` = array of object |
| multiField | `properties[name]` = array，元素为 `fieldType` 的 valueSchema |
| matrixScale | `properties[name]` = object：options/field 时每行一个属性；columns 时每行嵌套 object（列为格子） |
| steps | 各 step 字段/子块并入当前层 |
| choice（single） | `oneOf`：每支含 selector `const` + 该 option 字段 |
| choice（multiple） | 当前层 selector 为数组 + `anyOf` 各 option 字段支 |

说明：

- **hidden 字段仍进入** data schema（可提交）
- 配置了 `visibleWhen` 的字段不进入 `required`，`description` 追加条件说明（按 `options.locale` 输出中文或英文）
- 字段值类型来自 registry 的 `valueSchema`；`rule` 含 `REQ` 时写入父 object 的 `required`（choice 支内同样生效）
- 扩展字段在 `preset` / `registerField` 中声明 `valueSchema`（对象或 `(field) => schema`）；未声明则回退 `{ type: 'string' }`

### preset（推荐）

应用入口调用一次，同时完成：

1. **运行时校验**：合并进 `@kne/react-form-antd` 的 `RULES`
2. **编辑器规则面板**：写入「填写规则」勾选列表
3. **扩展填写项**：注册到字段类型 registry

内置规则 `REQ` / `TEL` / `EMAIL` 已内置，无需重复配置；传入同名 key 可覆盖运行时规则并更新编辑器 label。

```js
import { preset } from '@kne/form-creator';
import { Rate, Slider } from '@kne/react-form-antd';

preset({
  rules: {
    ID_CARD: {
      label: '身份证格式',
      reg: /^\d{17}[\dXx]$/,
      message: '%s格式不正确'
    },
    RATE_MIN: {
      label: '评分至少3星',
      validator: value => ({
        result: Number(value) >= 3,
        errMsg: Number(value) >= 3 ? '' : '评分至少 3 星'
      })
    }
  },
  fields: {
    Rate: {
      label: '评分',
      groupName: '评价组件',
      component: Rate,
      defaultProps: { count: 5 },
      propsSchema: [
        { name: 'count', label: '星星总数', type: 'number', min: 1, max: 10, defaultValue: 5 }
      ]
    }
  }
});
```

| 配置 | 类型 | 说明 |
|------|------|------|
| `rules` | `Record<string, RuleDef>` | key 为规则 token；`RuleDef` 含 `label` + `reg/message` 或 `validator` |
| `fields` | `Record<string, FieldDef>` | key 为字段 type；见下方 FieldDef |

**FieldDef** 常用字段：`label`、`component`、`groupName`、`defaultProps`、`propsSchema`、`valueSchema`、`formatDisplayValue`、`hasOptions`、`hasFieldProps` 等。

- `valueSchema`：该类型**提交值**的 JSON Schema 片段；可为对象，或 `(field) => schema`（可按 props 细化）。供 `schemaToDataSchema` 与 **SchemaContent 预览**使用；缺省回退 `{ type: 'string' }`。
  - `type`：`string` / `number` / `boolean` / `object` / `array`
  - `format`（可选）：`date` / `month` / `week` / `time` / `date-time` / `year` / `quarter` / `password` / `color` / `json`
  - `display`（可选）：`option`（取 label）/ `phone` / `file`（`components-core:File@FileLink`，图片用 `components-core:Image` 缩略图）/ `typed-date-range` / `date-to-today` / `html` / `money`
- `formatDisplayValue`：`(value, field, { formatMessage }) => string`，有则覆盖 `valueSchema` 默认预览。

扩展填写项时，用 `fields` 内的 `propsSchema` 声明可编辑的额外参数（写入字段 `props`），编辑器会按声明自动生成「填写项设置」表单：

```js
fields: {
  Rate: {
    label: '评分',
    component: Rate,
    valueSchema: { type: 'number' },
    propsSchema: [
      { name: 'count', label: '星星总数', type: 'number', min: 1, max: 10, defaultValue: 5 }
    ]
  },
  Slider: {
    label: '滑块',
    component: Slider,
    valueSchema: { type: 'number' },
    defaultProps: { min: 0, max: 100, step: 1 },
    propsSchema: [
      { name: 'min', label: '最小值', type: 'number', defaultValue: 0 },
      { name: 'max', label: '最大值', type: 'number', defaultValue: 100 },
      { name: 'step', label: '步长', type: 'number', min: 0, defaultValue: 1 },
      {
        name: 'tooltipPlacement',
        label: '提示位置',
        type: 'select',
        defaultValue: 'top',
        options: [
          { label: '上', value: 'top' },
          { label: '下', value: 'bottom' }
        ]
      },
      { name: 'dots', label: '显示刻度点', type: 'boolean' }
    ]
  }
}
```

### 扩展组件与校验（示例见「扩展组件与校验规则」）

使用 `preset({ rules, fields })` 即可，无需再单独调用 react-form-antd 的 `preset`。

`propsSchema` 项约定：

| 字段 | 说明 |
|------|------|
| name | 写入 `field.props` 的键名 |
| label | 编辑器展示名 |
| type | `string` \| `number` \| `boolean` \| `select` |
| placeholder | 输入提示（string/number/select） |
| defaultValue | 缺省值 |
| min / max | `type=number` 时的范围 |
| options | `type=select` 的选项 `{ label, value }[]` |

有 `propsSchema` 时会自动开启 `hasFieldProps`，无需再手写开关。
