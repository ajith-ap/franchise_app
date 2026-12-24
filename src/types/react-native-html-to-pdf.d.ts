// The library has no types of its own
declare module 'react-native-html-to-pdf' {
  const RNHTMLtoPDF: {
    convert(options: {
      html: string;
      fileName?: string;
      // In points, 72 per inch
      width?: number;
      height?: number;
    }): Promise<{filePath?: string}>;
  };
  export default RNHTMLtoPDF;
}
