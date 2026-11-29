export {}

declare global {
  interface SheetResponse {
    success: boolean
    data?: string[][]
    sheetUsed?: string
    message?: string
  }

  interface AppsScriptRunner {
    withSuccessHandler(handler: (response: SheetResponse) => void): AppsScriptRunner
    withFailureHandler(handler: (error: Error) => void): AppsScriptRunner
    getSheetData(tab: 'master' | 'penjualan' | 'clr', visitorMode: boolean): void
  }

  interface Window {
    google?: {
      script?: {
        run: AppsScriptRunner
      }
    }
  }
}
