import {PermissionsAndroid, Platform} from 'react-native';
import {buildReportHtml, ReportDocument} from './reportHtml';

const PDF = 'application/pdf';
const TIMEOUT_MS = 30000;

// A4 in points
const A4 = {width: 595, height: 842};

export type SavedPdf = {name: string; path: string};

// Loaded on first use: the file library fails on import in an app that was
// built before it was added, and that must not stop the whole app.
const pdfLibrary = () =>
  require('react-native-html-to-pdf')
    .default as typeof import('react-native-html-to-pdf').default;
const fileLibrary = () =>
  require('react-native-blob-util')
    .default as typeof import('react-native-blob-util').default;

// Android 10 and later need no permission to add a file to Downloads
const canSave = async () => {
  if (Platform.OS !== 'android' || Platform.Version >= 29) {
    return true;
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

const withTimeout = <T>(work: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('Creating the PDF took too long.')),
      TIMEOUT_MS,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

const createPdf = async (
  report: ReportDocument,
  name: string,
): Promise<SavedPdf> => {
  if (!(await canSave())) {
    throw new Error('Please allow storage access to download the report.');
  }

  const {filePath} = await withTimeout(
    pdfLibrary().convert({
      html: buildReportHtml(report),
      fileName: name,
      ...A4,
    }),
  );
  if (!filePath) {
    throw new Error('The PDF could not be created.');
  }
  if (Platform.OS !== 'android') {
    return {name: `${name}.pdf`, path: filePath};
  }

  const files = fileLibrary();
  try {
    const saved = await files.MediaCollection.copyToMediaStore(
      {name: `${name}.pdf`, parentFolder: '', mimeType: PDF},
      'Download',
      filePath,
    );
    // Android 9 and older answer with file://, which can't be opened as it is
    return {name: `${name}.pdf`, path: saved.replace(/^file:\/\//, '')};
  } finally {
    files.fs.unlink(filePath).catch(() => {});
  }
};

// The PDF library ignores a request made while another one is running, and
// never answers it
let running = false;

// Saves the report in the phone's Downloads folder
export const saveReportPdf = async (report: ReportDocument, name: string) => {
  if (running) {
    throw new Error('Another report is still downloading.');
  }
  running = true;
  try {
    return await createPdf(report, name.replace(/[^A-Za-z0-9_-]+/g, '_'));
  } finally {
    running = false;
  }
};

export const openPdf = async ({path}: SavedPdf) => {
  const files = fileLibrary();
  if (Platform.OS === 'android') {
    await files.android.actionViewIntent(path, PDF);
  } else {
    await files.ios.previewDocument(path);
  }
};
