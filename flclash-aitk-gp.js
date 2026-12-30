function main(config) {
  // 1. 確保原本嘅陣列存在
  if (!config["proxy-groups"]) {
    config["proxy-groups"] = [];
  }
  if (!config["rules"]) {
    config["rules"] = [];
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
    name: "香港自動",
    type: "url-test",
    url: "https://www.gstatic.com/generate_204",
    interval: 300,
    tolerance: 50,
    proxies: hkNodes.length > 0 ? hkNodes : ["DIRECT"]
  };

  const jpGroup = {
    name: "日本自動",
    type: "url-test",
    url: "https://www.gstatic.com/generate_204",
    interval: 300,
    tolerance: 50,
    proxies: jpNodes.length > 0 ? jpNodes : ["DIRECT"]
  };

  // 建立 TikTok 同 AI 自訂分組
  const baseSelectOptions = ["日本自動", "香港自動", ...allNodes, "DIRECT"];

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

  // 2. 將「香港自動」同「日本自動」插喺第 2、第 3 個位置（index 1 同 2）
  // 原本第 1 個（index 0）保持不變
  config["proxy-groups"].splice(1, 0, hkGroup, jpGroup);

  // 將 TikTok 同 AI 軟件放喺第 4、第 5 個位置（index 3 同 4），方便搵
  config["proxy-groups"].splice(3, 0, tiktokGroup, aiGroup);

  // 3. 定義 TikTok 同 AI 嘅分流規則
  const customRules = [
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
