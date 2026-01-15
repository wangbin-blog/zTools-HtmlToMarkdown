/**
 * HTML转Markdown工具类 - 支持TurnDown配置选项
 */
import { load } from "cheerio";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
export class HtmlToMarkdownConverter {
  constructor(options = {}) {
    // 合并默认选项和用户提供的选项
    this.options = {
      // 基础选项
      gfm: true,
      tables: true,
      breaks: true,
      // TurnDown特定选项
      headingStyle: "atx", // atx 或 setext
      hr: "***", // 分隔线样式
      bulletListMarker: "-", // 无序列表标记: -, +, *
      codeBlockStyle: "indented", // indented 或 fenced
      emDelimiter: "*", // 斜体分隔符: *, _
      fence: "```", // 代码块围栏
      strongDelimiter: "**", // 粗体分隔符: **, __
      linkStyle: "inlined", // 链接样式: inlined 或 referenced
      linkReferenceStyle: "full", // 引用样式: full, collapsed, shortcut
      // 其他选项
      removeComments: true,
      preserveHtml: false,
      fixRelativeLinks: true,
      // 合并用户选项
      ...options,
    };

    // 保存规则列表
    this.rulesList = options.rulesList || [];

    this.replaceRules=[
      { pattern: /TIP\s*(.*?)(?=\n\n|$)/g, replacement: '> [!TIP]\n> $1\n' },
      { pattern: /NOTE\s*(.*?)(?=\n\n|$)/g, replacement: '> [!NOTE]\n> $1\n' },
      { pattern: /WARNING\s*(.*?)(?=\n\n|$)/g, replacement: '> [!WARNING]\n> $1\n' },
      { pattern: /CAUTION\s*(.*?)(?=\n\n|$)/g, replacement: '> [!CAUTION]\n> $1\n' },
      { pattern: /IMPORTANT\s*(.*?)(?=\n\n|$)/g, replacement: '> [!IMPORTANT]\n> $1\n' },
      { pattern: /^\d+$/gm, replacement: '' },// 替换有序列表空行
      { pattern: /\n{3,}/g, replacement: '\n\n' },// 移除多余的空行（连续两个以上空行替换为一个）
      { pattern: /(\w+)(?:\s*)\n\n```\n([\s\S]*?)\n```/gm, replacement: '```$1\n$2\n```' },// 将代码块前的语言标识转换为正确的格式
    ]
  }

  /**
   * 设置规则列表
   * @param {Array} rules - 规则列表
   */
  setRules(rules) {
    this.rulesList = rules || [];
  }

  /**
   * 根据URL查找匹配的规则
   * @param {string} url - URL地址
   * @returns {Object|null} 匹配的规则对象或null
   */
  findMatchingRule(url) {
    console.log("rulesList:", this.rulesList.length);
    if (!this.rulesList || this.rulesList.length === 0) {
      return null;
    }
    for (const rule of this.rulesList) {
      try {
        console.log("rule.urlPattern:", rule.urlPattern);
        console.log("url:", url);
        const regex = new RegExp(rule.urlPattern, "i");
        console.log(regex.test(url));
        if (regex.test(url)) {
          return rule;
        }
      } catch (error) {
        console.warn("Invalid regex pattern in rule:", rule.urlPattern, error);
      }
    }

    return null;
  }

  /**
   * 使用规则处理HTML内容
   * @param {string} html - 原始HTML内容
   * @param {Object} rule - 匹配的规则
   * @param {string} url - URL地址
   * @returns {string} 处理后的HTML内容
   */
  processHtmlWithRule(html, rule, url) {
    let processedHtml = html;

    // 创建临时DOM元素来处理HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(processedHtml, "text/html");

    // 提取指定选择器的内容
    if (rule.innerSelector) {
      try {
        const contentElement = doc.querySelector(rule.innerSelector);
        if (contentElement) {
          // 创建一个新的文档片段
          const fragment = doc.createDocumentFragment();
          // 复制内容元素的所有子节点到片段
          while (contentElement.firstChild) {
            fragment.appendChild(contentElement.firstChild);
          }
          // 创建一个新的div来包裹提取的内容
          const newDiv = doc.createElement("div");
          newDiv.appendChild(fragment);
          // 更新处理后的HTML
          processedHtml = newDiv.innerHTML;
        }
      } catch (error) {
        console.warn(
          "Error extracting content with selector:",
          rule.innerSelector,
          error
        );
      }
    }
    // 处理图片属性
    if (rule.imageSelector) {
      try {
        // 重新解析处理后的HTML
        const updatedDoc = parser.parseFromString(processedHtml, "text/html");
        const images = updatedDoc.querySelectorAll("img");

        images.forEach((img) => {
          // 获取指定属性的图片URL
          const imgUrl = img.getAttribute(rule.imageSelector);
          if (imgUrl) {
            // 确保URL是完整的
            let fullImgUrl = imgUrl;
            if (this.options.fixRelativeLinks && !imgUrl.startsWith("http")) {
              try {
                // 创建基础URL对象
                const baseUrl = new URL(url);
                // 解析相对URL
                const absoluteUrl = new URL(imgUrl, baseUrl.origin).href;
                fullImgUrl = absoluteUrl;
              } catch (error) {
                console.warn(
                  "Error resolving relative image URL:",
                  imgUrl,
                  error
                );
              }
            }
            // 更新src属性
            img.setAttribute("src", fullImgUrl);
          }
        });

        // 更新处理后的HTML
        processedHtml = updatedDoc.body.innerHTML;
      } catch (error) {
        console.warn("Error processing images:", error);
      }
    }

    return processedHtml;
  }


  /**
   * 从URL获取HTML并转换为Markdown
   * @param {string} url - 网页URL
   * @returns {Promise<{markdown: string, title: string, url: string}>} 转换结果
   */
  async convertUrlToMarkdown(url) {
    try {
      // 查找匹配的规则
      const rule = this.findMatchingRule(url);
      console.log("匹配规则:", rule);

      // 准备请求头
      const headers = {
        "User-Agent":
          rule?.userAgent ||
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      };

      // 如果有额外的headers配置，尝试解析并添加
      if (rule?.headers) {
        try {
          const customHeaders = JSON.parse(rule.headers);
          Object.assign(headers, customHeaders);
        } catch (error) {
          console.warn("Invalid headers JSON in rule:", error);
        }
      }

      // 如果有cookie，添加到请求头
      if (rule?.cookie) {
        headers["Cookie"] = rule.cookie;
      }

      // 根据规则选择解析器
      let html;
      if (
        rule?.parser === "uBrowser" &&
        window.services &&
        window.services.fetchWithBrowser
      ) {
        // 使用uBrowser解析器（如果可用）
        html = await window.services.fetchWithBrowser({
          url,
          timeout: rule?.timeout || 5000,
        });
      } else {
        // 默认使用fetch
        const response = await fetch(url, {
          headers,
          method: rule?.requestMethod || "GET",
        });

        if (!response.ok) {
          throw new Error(`HTTP错误! 状态: ${response.status}`);
        }

        // 处理编码
        if (rule?.encoding && rule.encoding.toLowerCase() !== "utf-8") {
          // 对于非UTF-8编码，我们需要使用TextDecoder
          const buffer = await response.arrayBuffer();
          try {
            const decoder = new TextDecoder(rule.encoding);
            html = decoder.decode(buffer);
          } catch (error) {
            console.warn(
              "Failed to decode with specified encoding, falling back to UTF-8:",
              error
            );
            html = new TextDecoder("utf-8").decode(buffer);
          }
        } else {
          html = await response.text();
        }
      }

      // 使用规则处理HTML
      let processedHtml = html;
      if (rule) {
        processedHtml = this.processHtmlWithRule(html, rule, url);
      }
      // 转换为Markdown
      const markdown = this.htmlToMarkdown(processedHtml, rule??{});

      // const markdown = this.htmlToMarkdown(processedHtml);

      // 尝试提取标题
      let title = this.extractTitleFromHtml(html, rule);
      if (!title) {
        title = `从 ${url} 转换的文档`;
      }

      return {
        markdown,
        title,
        url,
        ruleName: rule?.name,
      };
    } catch (error) {
      console.error("URL转换失败:", error);
      throw new Error(`转换失败: ${error.message}`);
    }
  }
  /**
   * 使用turndown将HTML转换为Markdown
   * @param {string} html - HTML内容
   * @returns {string} Markdown内容
   */
  htmlToMarkdown(html, options = {}) {
    // 使用cheerio预处理HTML
    const $ = load(html);
    // 移除所有锚点链接
    $("a.header-anchor").remove();
    // 处理Docker Compose代码块
    const codeTags = $("code:has(span[leaf])");
    if (codeTags.length > 0) {
      let codeText = "";
      codeTags.each((index, tag) => {
        const span = $(tag).find("span[leaf]");
        const text = span.text().trim();
        if (text) {
          codeText += text + "\n";
        }
      });
      codeText = codeText.trim();
      // 替换所有拆分的<code>标签为完整的代码块
      codeTags
        .first()
        .before(`<pre><code class="yaml">${codeText}</code></pre>`);
      codeTags.remove();
    }
    const turndownService = new TurndownService({
      bulletListMarker: options.bulletListMarker || "-",
      codeBlockStyle: options.codeBlockStyle || "fenced",
      emDelimiter: options.emDelimiter || "*",
      headingStyle: options.headingStyle || "atx",
      hr: options.hr || "---",
      imageStyle: options.imageStyle || "inline",
      linkStyle: options.linkStyle || "inlined",
      preformattedCode: options.preformattedCode || true,
      strongDelimiter: options.strongDelimiter || "**",
      tableCellPadding: options.tableCellPadding || "  ",
    });

    // 启用GFM插件（支持表格等扩展语法）
    turndownService.use(gfm);

    // 处理代码组
    $(".vp-code-group").each((groupIndex, groupElement) => {

      const $group = $(groupElement);
      const $blocks = $group.find(".blocks");
      // 将每个代码块转换为Markdown
      let markdown = "";

      $blocks.find(".language-markdown").each((blockIndex, blockElement) => {
        const $block = $(blockElement);
        const classes = $block.attr("class")
          ? $block.attr("class").split(" ")
          : [];
        const langClass =
          classes.find((cls) => cls.startsWith("language-")) ||
          classes.find((cls) => cls.startsWith("lang-"));
        const lang = langClass
          ? langClass.replace(/language-|lang-/, "")
          : "markdown";

        // 提取代码内容，逐行处理以保留换行
        const $code = $block.find("pre code");
        const $lines = $code.find(".line");
        console.log($lines);
        let codeContent = "";
        $lines.each((lineIndex, lineElement) => {
          const $line = $(lineElement);
          codeContent += $line.text() + "\n";
        });
        // 保留所有换行符，仅移除首尾可能的空行
        codeContent = codeContent.replace(/^\n+|\n+$/g, "");
        // 确保代码块末尾有一个换行符
        codeContent = codeContent.endsWith("\n")
          ? codeContent
          : codeContent + "\n";

        // 生成Markdown代码块，保留所有换行符并设置正确语言
        markdown += `\n\n\`\`\`${lang}\n${codeContent}\n\`\`\``;
      });

      // 替换原代码组
      $group.replaceWith(markdown);
    });

    // 转换HTML到Markdown
    let markdownContent = turndownService.turndown($.html());

    // 清理Markdown内容
    this.replaceRules.forEach((rule,index) => {
      console.log(rule);
      console.log(markdownContent);
      var mt= markdownContent.match(rule.pattern);
      console.log(mt);
      const beforeLength = markdownContent.length;
      markdownContent = markdownContent.replace(rule.pattern, rule.replacement);
      const afterLength = markdownContent.length;
      console.log(`规则${index + 1}应用完成: 替换前${beforeLength}字符，替换后${afterLength}字符`); 
    });

    // 智能清理空行：保留代码块内部格式，只清理正文多余空行
    let lines = markdownContent.split("\n");
    let insideCodeBlock = false;
    let cleanedLines = [];

    for (let line of lines) {
      if (line.match(/^```/)) {
        insideCodeBlock = !insideCodeBlock;
        cleanedLines.push(line);
      } else if (insideCodeBlock) {
        cleanedLines.push(line);
      } else {
        // 清理正文多余空行
        line = line.trim();
        if (line || cleanedLines[cleanedLines.length - 1] !== "") {
          cleanedLines.push(line);
        }
      }
    }

    // 移除首尾空行
    let start = 0;
    while (start < cleanedLines.length && cleanedLines[start].trim() === "")
      start++;

    let end = cleanedLines.length - 1;
    while (end >= 0 && cleanedLines[end].trim() === "") end--;

    cleanedLines = cleanedLines.slice(start, end + 1);

    // 重构Markdown内容
    markdownContent = cleanedLines.join("\n");

        // 清理Markdown内容
    this.replaceRules.forEach((rule,index) => {
      console.log(rule);
      console.log(markdownContent);
      var mt= markdownContent.match(rule.pattern);
      console.log(mt);
      const beforeLength = markdownContent.length;
      markdownContent = markdownContent.replace(rule.pattern, rule.replacement);
      const afterLength = markdownContent.length;
      console.log(`规则${index + 1}应用完成: 替换前${beforeLength}字符，替换后${afterLength}字符`); 
    });
    return markdownContent;
  }

  /**
   * 提取HTML中的标题
   * @param {string} html - HTML内容
   * @param {Object} rule - 匹配的规则（可选）
   * @returns {string|null} 提取的标题
   */
  extractTitleFromHtml(html, rule = null) {
    // 首先尝试使用规则中指定的标题选择器
    if (rule && rule.titleRule) {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        const titleElement = doc.querySelector(rule.titleRule);

        if (titleElement) {
          return titleElement.textContent?.trim() || null;
        }
      } catch (error) {
        console.warn(
          "Error extracting title with selector:",
          rule.titleRule,
          error
        );
      }
    }

    // 然后尝试从title标签提取
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) {
      return titleMatch[1].trim();
    }

    // 最后尝试从h1标签提取
    const h1Match = html.match(/<h1[^>]*>(.*?)<\/h1>/is);
    if (h1Match) {
      // 移除HTML标签
      return h1Match[1].replace(/<[^>]+>/g, "").trim();
    }

    return null;
  }

  /**
   * 批量转换URL列表
   * @param {string[]} urls - URL列表
   * @returns {Promise<Array<{url: string, markdown: string, title: string, success: boolean, error?: string}>>} 批量转换结果
   */
  async batchConvertUrls(urls) {
    const results = [];

    for (const url of urls) {
      try {
        const result = await this.convertUrlToMarkdown(url);
        results.push({
          ...result,
          success: true,
        });
      } catch (error) {
        results.push({
          url,
          markdown: "",
          title: url,
          success: false,
          error: error.message,
        });
      }
    }

    return results;
  }

  /**
   * 保存转换结果为Markdown文件
   * @param {string} markdown - Markdown内容
   * @param {string} filename - 文件名（可选）
   * @returns {Promise<string>} 文件保存路径
   */
  async saveToFile(markdown, filename) {
    try {
      // 使用preload提供的服务
      if (window.services && window.services.writeMarkdownFile) {
        const options = {
          content: markdown,
          path: filename,
        };

        const filePath = window.services.writeMarkdownFile(options);
        return filePath;
      } else {
        throw new Error("保存服务不可用");
      }
    } catch (error) {
      console.error("保存文件失败:", error);
      throw error;
    }
  }

  /**
   * 转换本地HTML文件
   * @param {string} filePath - 文件路径
   * @returns {Promise<{success: boolean, title: string, markdown: string, error?: string}>} 转换结果
   */
  async convertLocalFile(filePath) {
    try {
      // 读取文件内容
      let htmlContent;

      if (window.services && window.services.readFile) {
        htmlContent = window.services.readFile(filePath);
      } else {
        // 降级方案 - 仅在浏览器环境可能有效
        const response = await fetch(filePath);
        if (!response.ok) {
          throw new Error(`文件读取失败: ${response.status}`);
        }
        htmlContent = await response.text();
      }

      // 转换HTML到Markdown
      const markdown = this.htmlToMarkdown(htmlContent);

      // 从文件名提取标题
      const pathSegments = filePath.split("/");
      const fileName = pathSegments[pathSegments.length - 1];
      const title = fileName.replace(/\.html?$/i, "");

      return {
        success: true,
        title: title,
        markdown: markdown,
      };
    } catch (error) {
      console.error("本地文件转换失败:", error);
      return {
        success: false,
        title: "",
        markdown: "",
        error: error.message,
      };
    }
  }
}

// 导出默认实例
export const converter = new HtmlToMarkdownConverter();

/**
 * 创建一个新的转换器实例，使用指定的TurnDown选项和规则
 * @param {Object} options - 配置选项
 * @param {Array} options.rulesList - 规则列表
 * @returns {HtmlToMarkdownConverter} 新的转换器实例
 */
export function createConverterWithOptions(options) {
  return new HtmlToMarkdownConverter(options);
}

/**
 * 设置全局转换器的规则列表
 * @param {Array} rulesList - 规则列表
 */
export function setGlobalRules(rulesList) {
  converter.setRules(rulesList);
}
