/**
 * 获取飞书 tenant_access_token
 * 缓存1小时（token有效期约2小时）
 */
let cachedToken = null;
let tokenExpiry = 0;

async function getTenantAccessToken() {
  const now = Date.now();
  if (cachedToken && tokenExpiry > now + 5 * 60 * 1000) {
    return cachedToken;
  }
  
  const res = await fetch('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      app_id: process.env.FEISHU_APP_ID,
      app_secret: process.env.FEISHU_APP_SECRET
    })
  });
  
  const data = await res.json();
  if (data.code === 0) {
    cachedToken = data.tenant_access_token;
    tokenExpiry = now + data.expire * 1000;
    return cachedToken;
  }
  throw new Error(`获取token失败: ${JSON.stringify(data)}`);
}

/**
 * 调用飞书多维表格 API
 */
async function callBitableApi(method, url, body = null) {
  const token = await getTenantAccessToken();
  const options = {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };
  if (body) options.body = JSON.stringify(body);
  
  const res = await fetch(url, options);
  return res.json();
}

const BASE_URL = 'https://open.feishu.cn/open-apis/bitable/v1';
const APP_TOKEN = 'A8IJbCklJa01iRsAxbRc3KW4nld';
const TABLE_ID = 'tbl2qEDFzIHcMeEv';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  try {
    const url = `${BASE_URL}/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`;
    
    if (req.method === 'GET') {
      // 获取所有记录
      let allRecords = [];
      let pageToken = '';
      
      do {
        const pageUrl = pageToken ? `${url}?page_token=${pageToken}&page_size=500` : `${url}?page_size=500`;
        const data = await callBitableApi('GET', pageUrl);
        
        if (data.code !== 0) {
          return res.status(500).json({ error: data.msg, code: data.code });
        }
        
        allRecords = allRecords.concat(data.data.items || []);
        pageToken = data.data.page_token || '';
        
        if (!data.data.has_more) break;
      } while (pageToken);
      
      return res.status(200).json({ 
        success: true, 
        records: allRecords,
        total: allRecords.length
      });
    }
    
    if (req.method === 'POST') {
      // 创建记录
      const data = await callBitableApi('POST', url, { fields: req.body });
      
      if (data.code !== 0) {
        return res.status(500).json({ error: data.msg, code: data.code });
      }
      
      return res.status(200).json({ success: true, record: data.data.record });
    }
    
    if (req.method === 'PATCH') {
      // 更新记录
      const { recordId } = req.query;
      if (!recordId) {
        return res.status(400).json({ error: '缺少 recordId' });
      }
      
      const data = await callBitableApi('PATCH', `${url}/${recordId}`, { fields: req.body });
      
      if (data.code !== 0) {
        return res.status(500).json({ error: data.msg, code: data.code });
      }
      
      return res.status(200).json({ success: true, record: data.data.record });
    }
    
    if (req.method === 'DELETE') {
      // 删除记录
      const { recordId } = req.query;
      if (!recordId) {
        return res.status(400).json({ error: '缺少 recordId' });
      }
      
      const data = await callBitableApi('DELETE', `${url}/${recordId}`);
      
      if (data.code !== 0) {
        return res.status(500).json({ error: data.msg, code: data.code });
      }
      
      return res.status(200).json({ success: true });
    }
    
    return res.status(405).json({ error: '方法不支持' });
    
  } catch (err) {
    console.error('API Error:', err);
    return res.status(500).json({ error: err.message });
  }
}
