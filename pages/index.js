import React, { useState, useEffect, useRef } from 'react';

const API_BASE = '/api/feishu/records';

const PLATFORMS = ['抖音', '小红书'];
const BRANDS = ['弥生', '极氧'];
const STATUSES = ['未发货', '已发货'];

export default function MediaHelper() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    对接人: '', 达人昵称: '', 收件人: '', 手机号: '', 收货地址: '',
    产品: '', 度数: '', 平台: '抖音', 品牌: '弥生',
    物流单号: '', 发货状态: '未发货', 备注: ''
  });
  const [wxInput, setWxInput] = useState('');
  const [showParser, setShowParser] = useState(false);
  const [parsedItems, setParsedItems] = useState([]);
  const [filter, setFilter] = useState({ status: '全部', platform: '全部', brand: '全部', search: '' });

  // 加载数据
  useEffect(() => { loadRecords(); }, []);

  async function loadRecords() {
    setLoading(true);
    try {
      const res = await fetch(API_BASE);
      const data = await res.json();
      if (data.success) {
        setRecords(data.records || []);
      } else {
        setError(data.error || '加载失败');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function addRecord(fields) {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields)
    });
    return res.json();
  }

  async function updateRecord(recordId, fields) {
    const res = await fetch(`${API_BASE}?recordId=${recordId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields)
    });
    return res.json();
  }

  async function deleteRecord(recordId) {
    const res = await fetch(`${API_BASE}?recordId=${recordId}`, { method: 'DELETE' });
    return res.json();
  }

  // 过滤
  const filteredRecords = records.filter(r => {
    const f = r.fields;
    if (filter.status !== '全部' && f['发货状态'] !== filter.status) return false;
    if (filter.platform !== '全部' && f['平台'] !== filter.platform) return false;
    if (filter.brand !== '全部' && f['品牌'] !== filter.brand) return false;
    if (filter.search) {
      const s = filter.search.toLowerCase();
      const text = `${f['对接人']||''}${f['达人昵称']||''}${f['收件人']||''}${f['手机号']||''}`.toLowerCase();
      if (!text.includes(s)) return false;
    }
    return true;
  });

  // 表单提交
  async function handleSubmit(e) {
    e.preventDefault();
    const fields = { ...formData };
    if (editingId) {
      await updateRecord(editingId, fields);
    } else {
      fields['添加时间'] = Date.now();
      await addRecord(fields);
    }
    await loadRecords();
    setShowAddForm(false);
    setEditingId(null);
    setFormData({ 对接人: '', 达人昵称: '', 收件人: '', 手机号: '', 收货地址: '', 产品: '', 度数: '', 平台: '抖音', 品牌: '弥生', 物流单号: '', 发货状态: '未发货', 备注: '' });
  }

  async function handleDelete(recordId) {
    if (!confirm('确定删除这条记录？')) return;
    await deleteRecord(recordId);
    await loadRecords();
  }

  function handleEdit(r) {
    setEditingId(r.record_id);
    setFormData(r.fields);
    setShowAddForm(true);
  }

  // 微信解析
  function parseWeChat() {
    const text = wxInput.trim();
    if (!text) return;
    const items = [];
    const segments = text.split(/[;；]/);
    for (const seg of segments) {
      const s = seg.trim();
      if (!s) continue;
      const phone = s.match(/1[3-9]\d{9}/)?.[0] || '';
      const products = [];
      const prodMatches = s.match(/(?:花色|产品)[:：]?\s*([^\n;,；，]+)/i);
      if (prodMatches) {
        const prodText = prodMatches[1].trim();
        products.push(...prodText.split(/[\s+]/).filter(p => p));
      }
      const degrees = [];
      const degMatches = s.match(/(?:度数)[:：]?\s*([\d\s\/]+)/i);
      if (degMatches) {
        const degText = degMatches[1].trim().replace(/\s+/g, ' ');
        if (degText) degrees.push(degText);
      }
      const address = extractAddress(s, phone);
      const name = extractName(s, phone);
      const buttJoint = extractButtJoint(s);
      const darenName = extractDarenName(s, buttJoint);
      const platform = s.includes('小红书') || s.includes('xhs') || s.includes('XHS') ? '小红书' : '抖音';
      if (items.length === 0 && !phone && !name && !address) continue;
      items.push({ 对接人: buttJoint, 达人昵称: darenName, 收件人: name, 手机号: phone, 收货地址: address, 产品: products.join(', '), 度数: degrees.join(', '), 平台: platform, 品牌: '弥生' });
    }
    setParsedItems(items);
  }

  async function importParsed() {
    for (const item of parsedItems) {
      await addRecord({ ...item, 发货状态: '未发货', 添加时间: Date.now() });
    }
    await loadRecords();
    setShowParser(false);
    setWxInput('');
    setParsedItems([]);
  }

  // 导出推单脚本
  function generatePushScript() {
    const unshipped = records.filter(r => r.fields['发货状态'] === '未发货');
    if (unshipped.length === 0) { alert('没有未发货订单'); return; }
    const script = generatePythonScript(unshipped);
    const blob = new Blob([script], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'push_to_erp.py';
    a.click();
  }

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto', padding: 20, fontFamily: 'system-ui' }}>
      <h1>📦 媒介发货助手（团队版）</h1>
      <p style={{ color: '#666' }}>数据已接入飞书多维表格，团队成员实时共享</p>

      {error && (
        <div style={{ background: '#fff2f0', border: '1px solid #ffccc7', padding: 10, borderRadius: 4, marginBottom: 10 }}>
          ❌ {error}
        </div>
      )}

      {/* 工具栏 */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <button onClick={() => setShowAddForm(true)} style={btnStyle('#1677ff')}>➕ 添加发货</button>
        <button onClick={() => setShowParser(true)} style={btnStyle('#52c41a')}>📱 解析微信</button>
        <button onClick={generatePushScript} style={btnStyle('#faad14')}>📜 生成推单脚本</button>
        <button onClick={loadRecords} style={btnStyle('#999')}>🔄 刷新</button>
      </div>

      {/* 过滤 */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <select value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })} style={selectStyle}>
          <option>全部</option><option>未发货</option><option>已发货</option>
        </select>
        <select value={filter.platform} onChange={e => setFilter({ ...filter, platform: e.target.value })} style={selectStyle}>
          <option>全部</option><option>抖音</option><option>小红书</option>
        </select>
        <select value={filter.brand} onChange={e => setFilter({ ...filter, brand: e.target.value })} style={selectStyle}>
          <option>全部</option><option>弥生</option><option>极氧</option>
        </select>
        <input type="text" placeholder="搜索..." value={filter.search} onChange={e => setFilter({ ...filter, search: e.target.value })} style={{ ...inputStyle, width: 200 }} />
      </div>

      {/* 添加/编辑表单 */}
      {showAddForm && (
        <div style={{ border: '1px solid #d9d9d9', padding: 20, borderRadius: 8, marginBottom: 20, background: '#fafafa' }}>
          <h3>{editingId ? '编辑发货' : '添加发货'}</h3>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <input placeholder="对接人" value={formData['对接人']} onChange={e => setFormData({ ...formData, 对接人: e.target.value })} style={inputStyle} required />
            <input placeholder="达人昵称" value={formData['达人昵称']} onChange={e => setFormData({ ...formData, 达人昵称: e.target.value })} style={inputStyle} required />
            <input placeholder="收件人" value={formData['收件人']} onChange={e => setFormData({ ...formData, 收件人: e.target.value })} style={inputStyle} required />
            <input placeholder="手机号" value={formData['手机号']} onChange={e => setFormData({ ...formData, 手机号: e.target.value })} style={inputStyle} required />
            <input placeholder="产品" value={formData['产品']} onChange={e => setFormData({ ...formData, 产品: e.target.value })} style={inputStyle} />
            <input placeholder="度数" value={formData['度数']} onChange={e => setFormData({ ...formData, 度数: e.target.value })} style={inputStyle} />
            <select value={formData['平台']} onChange={e => setFormData({ ...formData, 平台: e.target.value })} style={selectStyle}>
              {PLATFORMS.map(p => <option key={p}>{p}</option>)}
            </select>
            <select value={formData['品牌']} onChange={e => setFormData({ ...formData, 品牌: e.target.value })} style={selectStyle}>
              {BRANDS.map(b => <option key={b}>{b}</option>)}
            </select>
            <input placeholder="物流单号" value={formData['物流单号']} onChange={e => setFormData({ ...formData, 物流单号: e.target.value })} style={inputStyle} />
            <select value={formData['发货状态']} onChange={e => setFormData({ ...formData, 发货状态: e.target.value })} style={selectStyle}>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </select>
            <textarea placeholder="收货地址" value={formData['收货地址']} onChange={e => setFormData({ ...formData, 收货地址: e.target.value })} style={{ ...inputStyle, gridColumn: '1 / -1', minHeight: 60 }} />
            <textarea placeholder="备注" value={formData['备注']} onChange={e => setFormData({ ...formData, 备注: e.target.value })} style={{ ...inputStyle, gridColumn: '1 / -1', minHeight: 60 }} />
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10 }}>
              <button type="submit" style={btnStyle('#1677ff')}>{editingId ? '保存修改' : '添加'}</button>
              <button type="button" onClick={() => { setShowAddForm(false); setEditingId(null); }} style={btnStyle('#999')}>取消</button>
            </div>
          </form>
        </div>
      )}

      {/* 微信解析 */}
      {showParser && (
        <div style={{ border: '1px solid #d9d9d9', padding: 20, borderRadius: 8, marginBottom: 20, background: '#fafafa' }}>
          <h3>📱 解析微信消息</h3>
          <textarea value={wxInput} onChange={e => setWxInput(e.target.value)} placeholder="粘贴微信消息..." style={{ ...inputStyle, width: '100%', minHeight: 120, marginBottom: 10 }} />
          <button onClick={parseWeChat} style={btnStyle('#52c41a')}>解析</button>
          {parsedItems.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <p>解析到 {parsedItems.length} 条：</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead><tr style={{ background: '#f0f0f0' }}>
                  <th style={thStyle}>对接人</th><th style={thStyle}>达人</th><th style={thStyle}>手机</th><th style={thStyle}>产品</th><th style={thStyle}>度数</th><th style={thStyle}>平台</th>
                </tr></thead>
                <tbody>
                  {parsedItems.map((item, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={tdStyle}>{item['对接人']}</td><td style={tdStyle}>{item['达人昵称']}</td><td style={tdStyle}>{item['手机号']}</td>
                      <td style={tdStyle}>{item['产品']}</td><td style={tdStyle}>{item['度数']}</td><td style={tdStyle}>{item['平台']}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button onClick={importParsed} style={{ ...btnStyle('#1677ff'), marginTop: 10 }}>导入到表格</button>
            </div>
          )}
        </div>
      )}

      {/* 数据表格 */}
      <div style={{ border: '1px solid #d9d9d9', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 15px', background: '#f5f5f5', borderBottom: '1px solid #d9d9d9' }}>
          <span>共 {filteredRecords.length} 条记录</span>
          <span style={{ color: '#999' }}>数据实时同步至飞书多维表格</span>
        </div>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}>加载中...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#fafafa', borderBottom: '1px solid #d9d9d9' }}>
                  <th style={thStyle}>对接人</th>
                  <th style={thStyle}>达人</th>
                  <th style={thStyle}>收件人</th>
                  <th style={thStyle}>手机</th>
                  <th style={thStyle}>产品</th>
                  <th style={thStyle}>度数</th>
                  <th style={thStyle}>平台</th>
                  <th style={thStyle}>品牌</th>
                  <th style={thStyle}>物流</th>
                  <th style={thStyle}>状态</th>
                  <th style={thStyle}>操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map(r => {
                  const f = r.fields;
                  return (
                    <tr key={r.record_id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                      <td style={tdStyle}>{f['对接人']}</td>
                      <td style={tdStyle}>{f['达人昵称']}</td>
                      <td style={tdStyle}>{f['收件人']}</td>
                      <td style={tdStyle}>{f['手机号']}</td>
                      <td style={tdStyle}>{f['产品']}</td>
                      <td style={tdStyle}>{f['度数']}</td>
                      <td style={tdStyle}><span style={tagStyle(f['平台'] === '抖音' ? '#1677ff' : '#eb2f96')}>{f['平台']}</span></td>
                      <td style={tdStyle}><span style={tagStyle(f['品牌'] === '弥生' ? '#52c41a' : '#faad14')}>{f['品牌']}</span></td>
                      <td style={tdStyle}>{f['物流单号'] || '-'}</td>
                      <td style={tdStyle}>
                        <span style={tagStyle(f['发货状态'] === '已发货' ? '#52c41a' : '#999')}>
                          {f['发货状态']}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <button onClick={() => handleEdit(r)} style={{ ...btnStyle('#1677ff'), padding: '2px 8px', fontSize: 12 }}>编辑</button>
                        <button onClick={() => handleDelete(r.record_id)} style={{ ...btnStyle('#ff4d4f'), padding: '2px 8px', fontSize: 12, marginLeft: 5 }}>删除</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredRecords.length === 0 && (
              <div style={{ padding: 40, textAlign: 'center', color: '#999' }}>暂无数据</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// 样式
const btnStyle = (bg) => ({ background: bg, color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 14 });
const inputStyle = { padding: '8px 12px', border: '1px solid #d9d9d9', borderRadius: 4, fontSize: 14 };
const selectStyle = { padding: '8px 12px', border: '1px solid #d9d9d9', borderRadius: 4, fontSize: 14, background: '#fff' };
const thStyle = { padding: '10px 8px', textAlign: 'left', fontWeight: 600, fontSize: 12, color: '#666', whiteSpace: 'nowrap' };
const tdStyle = { padding: '8px', borderBottom: '1px solid #f0f0f0', fontSize: 13 };
const tagStyle = (bg) => ({ background: bg + '20', color: bg, padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600 });

// 解析辅助函数
function extractAddress(text, phone) {
  const patterns = [
    /(?:地址|收货地址|详细地址)[:：]?\s*([^\n,;，；]+)/i,
    /(?:省|市|区|县|路|街|号|镇|乡|村|栋|单元|室|层|楼|巷|道|大道|大街|弄|胡同|省|自治区|直辖市|特别行政区)[^\n,;，；]{10,}/,
    /[\u4e00-\u9fa5]{2,}(?:省|市|自治区|特别行政区)[\u4e00-\u9fa5]{2,}(?:市|区|县|州)[\u4e00-\u9fa5]{2,}(?:区|县|镇|乡|街道)[^\n,;，；]{10,}/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      let addr = m[1] ? m[1].trim() : m[0].trim();
      addr = addr.replace(new RegExp(phone, 'g'), '').trim();
      if (addr.length > 8) return addr;
    }
  }
  return '';
}

function extractName(text, phone) {
  const patterns = [
    /(?:姓名|收件人|收货人|名字)[:：]?\s*([\u4e00-\u9fa5]{2,6})/,
    /[\u4e00-\u9fa5]{2,6}(?=\s*1[3-9]\d{9})/,
    /([\u4e00-\u9fa5]{2,6})\s*(?:电话|手机|联系方式)/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1].trim();
  }
  return '';
}

function extractButtJoint(text) {
  const patterns = [
    /^([\u4e00-\u9fa5]{1,4})\s+/,
    /(?:对接人|负责人|业务)[:：]?\s*([\u4e00-\u9fa5]{1,4})/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1].trim();
  }
  return '';
}

function extractDarenName(text, buttJoint) {
  let clean = text;
  if (buttJoint) clean = clean.replace(new RegExp('^' + buttJoint + '\\s*'), '');
  const m = clean.match(/([\u4e00-\u9fa5a-zA-Z0-9_\-\u3040-\u309f\u30a0-\u30ff]{2,20})/);
  return m ? m[1].trim() : '';
}

// 生成推单Python脚本
function generatePythonScript(records) {
  const items = records.map(r => r.fields);
  return `# -*- coding: utf-8 -*-
# 推单脚本 - 由媒介发货助手生成
import json, time, hashlib, urllib.request

SID = 'youhoo3'
APPKEY = 'youhoo3-otb'
APPSECRET = '91e34d78447ed1837ed41ad011979898:14791798447676430845741cdf352e17'
BASE_URL = 'http://wdt.wangdian.cn/openapi'
SHOP_NO = 'MJ-Duxinyue'
LOGISTICS_NAME = '菜鸟圆通金马'
LOGISTICS_NO = 'CHYTJM'

items = ${JSON.stringify(items, null, 2)}

def sign(params, secret):
    sorted_params = sorted(params.items())
    sign_str = secret + ''.join(f'{k}{v}' for k, v in sorted_params) + secret
    return hashlib.md5(sign_str.encode()).hexdigest().upper()

for item in items:
    print(f"\\n处理: {item.get('达人昵称', '未知')}")
    rawTrade = {
        'shop_no': SHOP_NO,
        'trade_time': time.strftime('%Y-%m-%d %H:%M:%S'),
        'buyer_nick': item.get('达人昵称', ''),
        'receiver_name': item.get('收件人', ''),
        'receiver_mobile': item.get('手机号', ''),
        'receiver_address': item.get('收货地址', ''),
        'logistics_type': 1,
        'logistics_name': LOGISTICS_NAME,
        'logistics_no': LOGISTICS_NO,
    }
    rawTradeOrders = [{
        'goods_no': 'SAMPLE001',
        'spec_no': 'SAMPLE_SPEC',
        'num': 1,
        'price': 0.01,
        'remark': f"送样 | {item.get('品牌', '弥生')}-{item.get('平台', '抖音')}-{item.get('对接人', '')}-{item.get('达人昵称', '')}"
    }]
    body = [SHOP_NO, [rawTrade], rawTradeOrders]
    body_json = json.dumps(body, ensure_ascii=False, separators=(',', ':'))
    timestamp = int(time.time()) - 1325347200
    params = {
        'body': body_json, 'key': APPKEY, 'method': 'sales.RawTrade.pushSelf2',
        'salt': '123456', 'sid': SID, 'timestamp': str(timestamp),
    }
    params['sign'] = sign(params, APPSECRET)
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(BASE_URL, data=data, method='POST')
    req.add_header('Content-Type', 'application/x-www-form-urlencoded')
    try:
        resp = urllib.request.urlopen(req)
        result = json.loads(resp.read().decode())
        print(f"  结果: {result}")
    except Exception as e:
        print(f"  错误: {e}")

print("\\n推单完成！")
`;
}
