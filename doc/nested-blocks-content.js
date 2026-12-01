const { SchemaRenderer, SchemaContent, createBlock, createField, createStep, createChoiceOption } = _FormCreator;
const { useMemo, useState } = React;
const { Alert, Card, Col, Row, Segmented, Space, Typography } = antd;
const { Text } = Typography;

/**
 * 多层 block 嵌套：核对 SchemaContent 标题层级、嵌套 Part 拍平、list/choice/object/matrix/steps 组合是否丢块、叠卡。
 * 大致层级：
 *   formInfo
 *     └ object
 *         └ formInfo
 *   list
 *     └ itemBlocks: object + list
 *         └ itemBlocks: formInfo
 *   choice
 *     └ option.blocks: formInfo → blocks: list
 *   steps(focus)
 *     └ matrixScale
 *     └ list → itemBlocks: formInfo
 *
 * 可用顶部 Segmented 切换「有边框 / 无边框」，专门查非 card 模式下的间距与层级。
 */
const withBordered = (node, bordered) => {
  if (!node || typeof node !== 'object') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(item => withBordered(item, bordered));
  }
  const next = { ...node, bordered };
  if (Array.isArray(node.blocks)) {
    next.blocks = withBordered(node.blocks, bordered);
  }
  if (Array.isArray(node.itemBlocks)) {
    next.itemBlocks = withBordered(node.itemBlocks, bordered);
  }
  if (Array.isArray(node.items)) {
    next.items = node.items.map(step => {
      if (!step || typeof step !== 'object') {
        return step;
      }
      return {
        ...step,
        blocks: Array.isArray(step.blocks) ? withBordered(step.blocks, bordered) : step.blocks
      };
    });
  }
  if (Array.isArray(node.options)) {
    next.options = node.options.map(option => {
      if (!option || typeof option !== 'object') {
        return option;
      }
      return {
        ...option,
        blocks: Array.isArray(option.blocks) ? withBordered(option.blocks, bordered) : option.blocks
      };
    });
  }
  return next;
};

const nestedSchemaBase = {
  actions: {
    showSubmit: true,
    showReset: true,
    submitText: '提交并对照',
    resetText: '重置'
  },
  blocks: [
    createBlock('formInfo', {
      title: '项目概况（一级）',
      subtitle: '外层 formInfo，内嵌 object → formInfo；showIndex 时子模块字段连续编号',
      column: 2,
      showIndex: true,
      list: [
        createField({ type: 'Input', name: 'projectName', label: '项目名称', rule: 'REQ', props: { placeholder: '例如：增长实验平台' } }),
        createField({
          type: 'Select',
          name: 'priority',
          label: '优先级',
          rule: 'REQ',
          props: {
            placeholder: '请选择',
            options: [
              { label: 'P0', value: 'p0' },
              { label: 'P1', value: 'p1' },
              { label: 'P2', value: 'p2' }
            ]
          }
        })
      ],
      blocks: [
        createBlock('object', {
          name: 'owner',
          title: '负责人信息（二级 object）',
          column: 2,
          list: [
            createField({ type: 'Input', name: 'name', label: '姓名', rule: 'REQ', props: { placeholder: '负责人' } }),
            createField({ type: 'Input', name: 'email', label: '邮箱', rule: 'EMAIL', props: { placeholder: 'name@company.com' } })
          ],
          blocks: [
            createBlock('formInfo', {
              title: '协作备注（三级 formInfo）',
              column: 1,
              list: [createField({ type: 'TextArea', name: 'collabNote', label: '协作说明', block: true, props: { rows: 2, placeholder: '跨部门协作注意点' } })]
            })
          ]
        })
      ]
    }),
    createBlock('list', {
      title: '交付里程碑（list → itemBlocks）',
      name: 'milestones',
      addText: '添加里程碑',
      minLength: 1,
      list: [
        createField({ type: 'Input', name: 'title', label: '里程碑', rule: 'REQ', props: { placeholder: '例如：一期上线' } }),
        createField({
          type: 'RadioGroup',
          name: 'status',
          label: '状态',
          rule: 'REQ',
          props: {
            options: [
              { label: '进行中', value: 'doing' },
              { label: '已完成', value: 'done' },
              { label: '延期', value: 'delayed' }
            ]
          }
        })
      ],
      itemBlocks: [
        createBlock('object', {
          name: 'window',
          title: '时间窗口（item 内 object）',
          column: 2,
          list: [
            createField({ type: 'Input', name: 'start', label: '开始', props: { placeholder: '2026-01' } }),
            createField({ type: 'Input', name: 'end', label: '结束', props: { placeholder: '2026-03' } })
          ]
        }),
        createBlock('list', {
          title: '检查项（item 内再套 list）',
          name: 'checks',
          addText: '添加检查项',
          list: [createField({ type: 'Input', name: 'item', label: '检查项', rule: 'REQ', props: { placeholder: '例如：灰度开关' } })],
          itemBlocks: [
            createBlock('formInfo', {
              title: '检查说明（第四层 formInfo）',
              column: 1,
              list: [createField({ type: 'TextArea', name: 'detail', label: '说明', block: true, props: { rows: 2, placeholder: '验收标准' } })]
            })
          ]
        })
      ]
    }),
    createBlock('choice', {
      title: '交付对象类型（choice → option.blocks）',
      mode: 'single',
      selectorName: 'deliveryTarget',
      selectorInData: true,
      options: [
        createChoiceOption({
          id: 'internal',
          title: '内部团队',
          blocks: [
            createBlock('formInfo', {
              title: '内部对接',
              column: 2,
              list: [
                createField({ type: 'Input', name: 'teamName', label: '团队', rule: 'REQ', props: { placeholder: '例如：增长研发' } }),
                createField({ type: 'Input', name: 'slackChannel', label: '频道', props: { placeholder: '#growth' } })
              ],
              blocks: [
                createBlock('list', {
                  title: '对接人',
                  name: 'contacts',
                  addText: '添加对接人',
                  list: [
                    createField({ type: 'Input', name: 'contactName', label: '姓名', rule: 'REQ', props: { placeholder: '对接人' } }),
                    createField({ type: 'Input', name: 'role', label: '角色', props: { placeholder: '例如：产品' } })
                  ]
                })
              ]
            })
          ]
        }),
        createChoiceOption({
          id: 'external',
          title: '外部客户',
          blocks: [
            createBlock('formInfo', {
              title: '客户信息',
              column: 2,
              list: [
                createField({ type: 'Input', name: 'customerName', label: '客户名', rule: 'REQ', props: { placeholder: '客户名称' } }),
                createField({ type: 'Input', name: 'contractNo', label: '合同号', props: { placeholder: '合同编号' } })
              ]
            })
          ]
        })
      ]
    }),
    createBlock('steps', {
      title: '验收确认',
      stepsStyle: 'focus',
      showIndex: true,
      items: [
        createStep({
          title: '能力成熟度矩阵',
          column: 1,
          list: [],
          blocks: [
            createBlock('matrixScale', {
              name: 'maturity',
              title: '',
              rowTitle: '能力项',
              layout: 'options',
              fieldType: 'RadioGroup',
              rows: [
                { label: '需求澄清', name: 'clarify' },
                { label: '联调质量', name: 'qa' },
                { label: '上线复盘', name: 'retro' }
              ],
              options: [
                { label: '较弱', value: 'low' },
                { label: '一般', value: 'mid' },
                { label: '较强', value: 'high' }
              ]
            })
          ]
        }),
        createStep({
          title: '遗留问题清单',
          subtitle: '可再嵌套一层说明',
          column: 1,
          list: [],
          blocks: [
            createBlock('list', {
              name: 'openIssues',
              title: '',
              minLength: 1,
              list: [
                createField({ type: 'Input', name: 'issue', label: '问题', rule: 'REQ', props: { placeholder: '遗留问题' } }),
                createField({
                  type: 'RadioGroup',
                  name: 'severity',
                  label: '严重度',
                  props: {
                    options: [
                      { label: '高', value: 'high' },
                      { label: '中', value: 'mid' },
                      { label: '低', value: 'low' }
                    ]
                  }
                })
              ],
              itemBlocks: [
                createBlock('formInfo', {
                  title: '跟进计划',
                  column: 1,
                  list: [createField({ type: 'TextArea', name: 'plan', label: '计划', block: true, props: { rows: 2, placeholder: '负责人 / 截止时间' } })]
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
  projectName: '增长实验平台',
  priority: 'p0',
  owner: {
    name: '张三',
    email: 'zhangsan@company.com',
    collabNote: '需与数据组周会同步实验口径'
  },
  milestones: [
    {
      title: '一期上线',
      status: 'doing',
      window: { start: '2026-01', end: '2026-03' },
      checks: [
        {
          item: '灰度开关',
          detail: '按租户白名单放量，回滚预案已评审'
        }
      ]
    },
    {
      title: '二期报表',
      status: 'delayed',
      window: { start: '2026-04', end: '2026-05' },
      checks: [{ item: '指标口径', detail: '与 BI 确认留存定义' }]
    }
  ],
  deliveryTarget: 'internal',
  teamName: '增长研发',
  slackChannel: '#growth',
  contacts: [
    { contactName: '李四', role: '产品' },
    { contactName: '王五', role: '后端' }
  ],
  maturity: {
    clarify: 'high',
    qa: 'mid',
    retro: 'low'
  },
  openIssues: [
    {
      issue: '移动端矩阵表头在窄屏折行',
      severity: 'mid',
      plan: '下周跟进 form-creator SchemaContent 样式'
    }
  ]
};

const NestedBlocksContentExample = () => {
  const [data, setData] = useState(demoAnswers);
  const [cardMode, setCardMode] = useState('plain');
  const bordered = cardMode === 'card';
  const nestedSchema = useMemo(() => withBordered(nestedSchemaBase, bordered), [bordered]);

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message="多层 block 嵌套：填写 ↔ SchemaContent"
        description={
          <span>
            覆盖 <Text code>formInfo→object→formInfo</Text>、<Text code>list→itemBlocks→list→itemBlocks</Text>、
            <Text code>choice→option.blocks→formInfo→list</Text>、<Text code>steps(focus)→matrixScale / list</Text>
            。「项目概况」与「验收确认」已开 showIndex：填写与答卷展示应为同一套连续序号（子模块不从 1
            重起；steps 每步独立）。可用下方开关切换有边框 / 无边框查样式。
          </span>
        }
      />
      <Space wrap align="center">
        <Text type="secondary">模块边框：</Text>
        <Segmented
          value={cardMode}
          onChange={setCardMode}
          options={[
            { label: '无边框（非 card）', value: 'plain' },
            { label: '有边框（card）', value: 'card' }
          ]}
        />
      </Space>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card size="small" title={`填写（SchemaRenderer · ${bordered ? '有边框' : '无边框'}）`} bordered>
            <SchemaRenderer
              key={cardMode}
              schema={nestedSchema}
              formProps={{
                data: demoAnswers,
                onSubmit: values => setData(values)
              }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card size="small" title={`答卷展示（SchemaContent · ${bordered ? '有边框' : '无边框'}）`} bordered>
            <SchemaContent key={cardMode} schema={nestedSchema} data={data} />
          </Card>
        </Col>
      </Row>
    </Space>
  );
};

render(<NestedBlocksContentExample />);
