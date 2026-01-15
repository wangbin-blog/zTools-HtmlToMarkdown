// 规则接口定义
export interface Rule {
  id: string;
  name: string;
  urlPattern: string;
  imageSelector?: string;
  innerSelector?: string;
  titleRule?: string;
  parser?: 'http' | 'uBrowser';
  requestMethod?: string;
  encoding?: string;
  timeout?: number;
  headers?: string;
  cookie?: string;
  userAgent?: string;
}

// 设置接口定义
export interface Settings {
  // 转换选项
  convertOptions: {
    removeComments: boolean;
    preserveHtml: boolean;
    fixRelativeLinks: boolean;
    imageDownload: boolean;
    imagePath: string;
    autoCopy: boolean;
  };
  // 样式选项
  styleOptions: {
    theme: 'light' | 'dark' | 'auto';
    fontSize: number;
    lineHeight: number;
  };
  // TurnDown设置
  turndownOptions: {
    headingStyle: string;
    hr: string;
    bulletListMarker: string;
    codeBlockStyle: string;
    emDelimiter: string;
    fence: string;
    strongDelimiter: string;
    linkStyle: string;
    linkReferenceStyle: string;
  };
  // 快捷键设置
  shortcuts: {
    convert: string;
    copy: string;
    save: string;
  };
  // 其他设置
  otherOptions: {
    autoConvert: boolean;
    showNotifications: boolean;
    clearCache: boolean;
    useCustomCss: boolean;
    customCss: string;
  };
}