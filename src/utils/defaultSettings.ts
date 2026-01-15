// 默认设置列表
import { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  convertOptions: {
    removeComments: true,
    preserveHtml: false,
    fixRelativeLinks: true,
    imageDownload: false,
    imagePath: 'image',
    autoCopy: false
  },
  styleOptions: {
    theme: 'light',
    fontSize: 14,
    lineHeight: 1.6
  },
  turndownOptions: {
    headingStyle: 'atx',
    hr: '***',
    bulletListMarker: '-',
    codeBlockStyle: 'indented',
    emDelimiter: '*',
    fence: '```',
    strongDelimiter: '**',
    linkStyle: 'inlined',
    linkReferenceStyle: 'full'
  },
  shortcuts: {
    convert: 'Ctrl+Enter',
    copy: 'Ctrl+C',
    save: 'Ctrl+S'
  },
  otherOptions: {
    autoConvert: false,
    showNotifications: true,
    clearCache: false,
    useCustomCss: false,
    customCss: ''
  }
};