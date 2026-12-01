const { SchemaRenderer, SchemaContent, createBlock, createField, createStep } = _FormCreator;
const { useState } = React;
const { Alert, Card, Col, Row, Space, Typography } = antd;
const { Text } = Typography;

/** 贴近经理问卷：分步 + 矩阵量表 + 列表逐条核对；左侧填写，右侧 SchemaContent 展示 */
const questionnaireSchema = {
  actions: {
    showSubmit: true,
    showReset: true,
    submitText: '提交本卷',
    resetText: '重置'
  },
  blocks: [
    createBlock('steps', {
      title: '岗位工作盘点',
      stepsStyle: 'focus',
      showIndex: true,
      bordered: true,
      items: [
        createStep({
          title: '开始前：确认基本信息',
          column: 1,
          list: [
            createField({
              type: 'RadioGroup',
              name: 'teamSize',
              label: '您管理的团队目前有多少人直接承担本岗位类工作？',
              rule: 'REQ',
              props: {
                options: [
                  { label: '5 人以下', value: 'lt5' },
                  { label: '5–20 人', value: '5to20' },
                  { label: '20 人以上', value: 'gt20' }
                ]
              }
            }),
            createField({
              type: 'Input',
              name: 'workLocation',
              label: '请写出这些同事的主要工作地点',
              rule: 'REQ',
              props: { placeholder: '例如：上海 / 远程' }
            }),
            createField({
              type: 'CheckboxGroup',
              name: 'aiTools',
              label: '过去 6 个月，您或团队用过哪些 AI 工具处理工作？（没用的就不用勾）',
              props: {
                options: [
                  { label: '公司配的 AI 助手（Copilot / 企业版 ChatGPT 等）', value: 'company' },
                  { label: '个人常用的通用大模型', value: 'personal' },
                  { label: '业务系统内嵌的 AI 能力', value: 'embedded' }
                ]
              }
            }),
            createField({
              type: 'RadioGroup',
              name: 'ack',
              label: '本次作答须知',
              rule: 'REQ',
              props: {
                options: [{ label: '我已了解，同意并开始', value: 'ok' }]
              }
            })
          ]
        }),
        createStep({
          title: '先看大块：这块工作还做吗',
          column: 1,
          list: [],
          blocks: [
            createBlock('matrixScale', {
              name: 'workBlocks',
              title: '',
              rowTitle: '工作块',
              layout: 'options',
              fieldType: 'RadioGroup',
              rule: 'REQ',
              bordered: false,
              rows: [
                { label: '获客与线索', name: 'leads' },
                { label: '转化与成交', name: 'convert' },
                { label: '客户成功与续约', name: 'success' },
                { label: '团队管理与复盘', name: 'manage' }
              ],
              options: [
                { label: '在做（正常执行）', value: 'doing' },
                { label: '很少做', value: 'rare' },
                { label: '说不清', value: 'unclear' },
                { label: '已不做了', value: 'stopped' }
              ]
            })
          ]
        }),
        createStep({
          title: '逐条核对：这些任务还在做吗',
          subtitle: '逐条确认团队的真实工作',
          column: 1,
          list: [],
          blocks: [
            createBlock('list', {
              name: 'tasks',
              title: '',
              bordered: false,
              minLength: 1,
              list: [
                createField({
                  type: 'RadioGroup',
                  name: 'status',
                  label: '团队现在还做这件事吗？',
                  rule: 'REQ',
                  props: {
                    options: [
                      { label: '在做（正常执行）', value: 'doing' },
                      { label: '很少做', value: 'rare' },
                      { label: '说不清', value: 'unclear' },
                      { label: '已不做了', value: 'stopped' }
                    ]
                  }
                }),
                createField({
                  type: 'RadioGroup',
                  name: 'importance',
                  label: '这件事对您团队有多重要？',
                  props: {
                    options: [
                      { label: '5 关键核心：谈砸了或做错直接影响年度业绩', value: '5' },
                      { label: '4 重要', value: '4' },
                      { label: '3 一般', value: '3' },
                      { label: '2 次要', value: '2' },
                      { label: '1 可有可无', value: '1' }
                    ]
                  },
                  visibleWhen: {
                    logic: 'and',
                    conditions: [{ field: 'status', op: 'in', value: ['doing', 'rare'] }]
                  }
                }),
                createField({
                  type: 'TextArea',
                  name: 'reason',
                  label: '用一句话说明为什么这么判断',
                  block: true,
                  props: { rows: 2, placeholder: '请输入' },
                  visibleWhen: {
                    logic: 'and',
                    conditions: [{ field: 'status', op: 'in', value: ['doing', 'rare', 'unclear'] }]
                  }
                })
              ],
              itemBlocks: [
                createBlock('formInfo', {
                  title: '任务名称',
                  bordered: true,
                  column: 1,
                  list: [createField({ type: 'Input', name: 'taskName', label: '任务', rule: 'REQ', props: { placeholder: '例如：设计增长实验' } })]
                })
              ]
            })
          ]
        })
      ]
    })
  ]
};

const demoAnswers = {
  teamSize: 'gt20',
  workLocation: '上海 / 部分远程',
  aiTools: ['company', 'personal'],
  ack: 'ok',
  workBlocks: {
    leads: 'doing',
    convert: 'doing',
    success: 'rare',
    manage: 'doing'
  },
  tasks: [
    {
      taskName: '设计增长实验',
      status: 'doing',
      importance: '5',
      reason: '直接决定季度获客质量'
    },
    {
      taskName: '输出月度增长机会清单',
      status: 'stopped'
    }
  ]
};

const QuestionnaireStepsContentExample = () => {
  const [data, setData] = useState(demoAnswers);

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="分步问卷：填写与 SchemaContent 对照"
        description={
          <span>
            覆盖业务常见结构：<Text code>steps</Text>（focus）+ <Text code>matrixScale</Text> 选项矩阵 +{' '}
            <Text code>list</Text> 逐条核对。左侧可改答并提交，右侧 <Text code>SchemaContent</Text> 按矩阵表头/行列勾选展示，与填写态同构。
          </span>
        }
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card size="small" title="填写（SchemaRenderer）" bordered>
            <SchemaRenderer
              schema={questionnaireSchema}
              formProps={{
                data: demoAnswers,
                onSubmit: values => setData(values)
              }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card size="small" title="答卷展示（SchemaContent）" bordered>
            <SchemaContent schema={questionnaireSchema} data={data} />
          </Card>
        </Col>
      </Row>
    </Space>
  );
};

render(<QuestionnaireStepsContentExample />);
