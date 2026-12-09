// WebView commands: turn off the browser's own page zoom in the desktop window.

#[tauri::command(rename_all = "snake_case")]
pub fn disable_zoom(window: tauri::WebviewWindow) -> Result<(), String> {
    crate::configure_webview_zoom(&window);
    Ok(())
}
