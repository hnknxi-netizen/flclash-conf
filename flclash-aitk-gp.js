function main(config) {
  // 1. 確保原本嘅陣列存在
  if (!config["proxy-groups"]) {
    config["proxy-groups"] = [];
  }
  if (!config["rules"]) {
    config["rules"] = [];
  }

  // 保留 IPv6，並令 IPv6 流量經代理出去，唔好直連走漏真 IPv6
  config.ipv6 = true;

  // 防 DNS 泄露：查詢經 FlClash 用加密 DNS，唔直去屋企寬頻商 DNS
  if (!config.dns) {
    config.dns = {};
  }
  config.dns.enable = true;
  config.dns.ipv6 = true;
  config.dns["enhanced-mode"] = "fake-ip";
  config.dns["fake-ip-range"] = "198.18.0.1/16";
  config.dns["fake-ip-range6"] = "fdfe:dcba:9876::1/64";
  config.dns["fake-ip-filter"] = ["*.lan", "*.local"];
  config.dns["respect-rules"] = true;
  config.dns.nameserver = [
    "https://cloudflare-dns.com/dns-query",
    "https://dns.google/dns-query"
  ];
  config.dns["proxy-server-nameserver"] = [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query"
  ];
  config.dns["direct-nameserver"] = [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query"
  ];

  if (config.tun) {
    if (!config.tun["inet6-address"]) {
      config.tun["inet6-address"] = ["fdfe:dcba:9876::1/126"];
    }
    config.tun["dns-hijack"] = ["any:53", "tcp://any:53"];
  }

  // 取得訂閱入面所有節點嘅名
  const allNodes = (config.proxies || []).map(p => p.name);

  // 用正則表達式篩選香港同日本節點
  const hkRegex = /香港|HK|Hong Kong|🇭🇰/i;
  const jpRegex = /日本|JP|Japan|🇯🇵/i;

  const hkNodes = allNodes.filter(name => hkRegex.test(name));
  const jpNodes = allNodes.filter(name => jpRegex.test(name));

  // 如果訂閱入面真係搵唔到對應地區節點，就放返 DIRECT 避免報錯
  const hkGroup = {
    name: "HK-Auto",
    type: "url-test",
    url: "https://www.gstatic.com/generate_204",
    interval: 300,
    tolerance: 50,
    proxies: hkNodes.length > 0 ? hkNodes : ["DIRECT"]
  };

  const jpGroup = {
    name: "JP-Auto",
    type: "url-test",
    url: "https://www.gstatic.com/generate_204",
    interval: 300,
    tolerance: 50,
    proxies: jpNodes.length > 0 ? jpNodes : ["DIRECT"]
  };

  // 建立 TikTok、AI 同消息推送自訂分組
  const baseSelectOptions = ["JP-Auto", "HK-Auto", ...allNodes, "DIRECT"];

  const tiktokGroup = {
    name: "TikTok",
    type: "select",
    proxies: baseSelectOptions
  };

  const aiGroup = {
    name: "AI 軟件",
    type: "select",
    proxies: baseSelectOptions
  };

  // 消息推送預設行 HK-Auto，推送最緊要穩
  const pushGroup = {
    name: "消息推送",
    type: "select",
    proxies: ["HK-Auto", "JP-Auto", ...allNodes, "DIRECT"]
  };

  // 喺默認代理分組入面都顯示 HK-Auto 同 JP-Auto，方便直接揀
  // 搵唔到叫呢啲名嘅分組，就當訂閱第一個分組係默認代理
  const defaultGroupNames = ["默認代理", "默认代理", "Default", "PROXY", "代理", "節點選擇", "节点选择", "手動選擇", "手动选择"];
  const defaultGroup =
    config["proxy-groups"].find(g => defaultGroupNames.includes(g.name)) ||
    config["proxy-groups"][0];

  if (defaultGroup) {
    if (!Array.isArray(defaultGroup.proxies)) {
      defaultGroup.proxies = [];
    }
    const autoGroups = ["HK-Auto", "JP-Auto"].filter(
      name => !defaultGroup.proxies.includes(name)
    );
    // 放喺原本第一個選項後面，唔改原本預設揀邊個，又容易搵
    defaultGroup.proxies.splice(
      defaultGroup.proxies.length > 0 ? 1 : 0,
      0,
      ...autoGroups
    );
  }

  // 2. 將「HK-Auto」同「JP-Auto」插喺第 2、第 3 個位置（index 1 同 2）
  // 原本第 1 個（index 0）保持不變
  config["proxy-groups"].splice(1, 0, hkGroup, jpGroup);

  // 將 TikTok、AI 軟件同消息推送放喺第 4 至第 6 個位置，方便搵
  config["proxy-groups"].splice(3, 0, tiktokGroup, aiGroup, pushGroup);

  // 3. 定義分流規則
  // WebRTC 防泄露：STUN 查詢強制行默認代理，唔俾佢直連露真 IP
  const defaultGroupName = defaultGroup ? defaultGroup.name : "HK-Auto";
  const stunRules = [
    `AND,((NETWORK,UDP),(DST-PORT,3478)),${defaultGroupName}`,
    `AND,((NETWORK,UDP),(DST-PORT,5349)),${defaultGroupName}`,
    `AND,((NETWORK,UDP),(DST-PORT,19302)),${defaultGroupName}`,
    `DOMAIN-KEYWORD,stun,${defaultGroupName}`
  ];

  // 消息推送：Google FCM 同 Apple APNs，域名加端口一齊捉
  const pushRules = [
    "DOMAIN-SUFFIX,push.apple.com,消息推送",
    "DOMAIN-KEYWORD,mtalk,消息推送",
    "DOMAIN,android.apis.google.com,消息推送",
    "DOMAIN,device-provisioning.googleapis.com,消息推送",
    "DOMAIN,firebaseinstallations.googleapis.com,消息推送",
    "DOMAIN,fcm.googleapis.com,消息推送",
    "DOMAIN,fcmregistrations.googleapis.com,消息推送",
    "AND,((NETWORK,TCP),(DST-PORT,5223)),消息推送",
    "AND,((NETWORK,TCP),(DST-PORT,5228-5230)),消息推送"
  ];

  const customRules = [
    ...stunRules,
    ...pushRules,
    // --- TikTok 規則 ---
    "DOMAIN-SUFFIX,tiktok.com,TikTok",
    "DOMAIN-SUFFIX,tiktokv.com,TikTok",
    "DOMAIN-SUFFIX,tiktokcdn.com,TikTok",
    "DOMAIN-SUFFIX,tiktokcdn-us.com,TikTok",
    "DOMAIN-SUFFIX,byteoversea.com,TikTok",
    "DOMAIN-SUFFIX,ibytedtos.com,TikTok",
    "DOMAIN-SUFFIX,muscdn.com,TikTok",
    "DOMAIN-SUFFIX,musical.ly,TikTok",
    "DOMAIN-KEYWORD,tiktok,TikTok",

    // --- AI 軟件規則 (OpenAI / Claude / Gemini / Perplexity / Grok) ---
    // OpenAI / ChatGPT
    "DOMAIN-SUFFIX,openai.com,AI 軟件",
    "DOMAIN-SUFFIX,chatgpt.com,AI 軟件",
    "DOMAIN-SUFFIX,oaistatic.com,AI 軟件",
    "DOMAIN-SUFFIX,oaiusercontent.com,AI 軟件",
    "DOMAIN-KEYWORD,openai,AI 軟件",
    // Anthropic / Claude
    "DOMAIN-SUFFIX,anthropic.com,AI 軟件",
    "DOMAIN-SUFFIX,claude.ai,AI 軟件",
    // Google Gemini / AI Studio
    "DOMAIN-SUFFIX,gemini.google.com,AI 軟件",
    "DOMAIN-SUFFIX,aistudio.google.com,AI 軟件",
    "DOMAIN-SUFFIX,makersuite.google.com,AI 軟件",
    "DOMAIN-SUFFIX,generativelanguage.googleapis.com,AI 軟件",
    // Perplexity & xAI (Grok)
    "DOMAIN-SUFFIX,perplexity.ai,AI 軟件",
    "DOMAIN-SUFFIX,grok.com,AI 軟件",
    "DOMAIN-SUFFIX,x.ai,AI 軟件"
  ];

  // 將自訂規則放喺最前面，確保優先匹配
  config["rules"] = [...customRules, ...config["rules"]];

  return config;
}
