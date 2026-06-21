use serde::{Deserialize, Serialize};

#[cfg_attr(feature = "typegen", derive(ts_rs::TS))]
#[cfg_attr(feature = "typegen", ts(rename_all = "camelCase"))]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UiTimingSample {
    pub keydown_at_ms: f64,
    pub encode_started_at_ms: f64,
    pub sent_at_ms: f64,
    pub main_received_at_ms: f64,
    pub decode_started_at_ms: f64,
    pub decode_ended_at_ms: f64,
    pub patch_started_at_ms: f64,
    pub patch_ended_at_ms: f64,
    pub render_ended_at_ms: f64,
    pub worker_started_at_ms: f64,
    pub wasm_started_at_ms: f64,
    pub wasm_ended_at_ms: f64,
    pub worker_ended_at_ms: f64,
    pub char_label: String,
    pub patch_count: u32,
}

#[cfg_attr(feature = "typegen", derive(ts_rs::TS))]
#[cfg_attr(
    feature = "typegen",
    ts(tag = "type", rename_all = "camelCase")
)]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum AppEvent {
    UiTextChanged { text: String },
    UiTimingSample {
        keydown_at_ms: f64,
        encode_started_at_ms: f64,
        sent_at_ms: f64,
        main_received_at_ms: f64,
        decode_started_at_ms: f64,
        decode_ended_at_ms: f64,
        patch_started_at_ms: f64,
        patch_ended_at_ms: f64,
        render_ended_at_ms: f64,
        worker_started_at_ms: f64,
        wasm_started_at_ms: f64,
        wasm_ended_at_ms: f64,
        worker_ended_at_ms: f64,
        char_label: String,
        patch_count: u32,
    },
}
