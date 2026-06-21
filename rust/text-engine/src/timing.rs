use crate::event::UiTimingSample;

const HISTORY_CAPACITY: usize = 64;
const RECENT_VISIBLE: usize = 10;

#[derive(Debug, Clone, PartialEq)]
pub struct TimingRecord {
    pub key: String,
    pub main_ms: f64,
    pub encode_ms: f64,
    pub to_worker_ms: f64,
    pub from_worker_ms: f64,
    pub wasm_ms: f64,
    pub shell_ms: f64,
    pub decode_ms: f64,
    pub patch_ms: f64,
    pub render_ms: f64,
    pub total_ms: f64,
    pub patch_count: u32,
}

#[derive(Debug, Clone, PartialEq, Default)]
pub struct TimingState {
    history: Vec<TimingRecord>,
}

impl TimingState {
    pub fn record(&mut self, sample: &UiTimingSample) {
        let main_ms = duration(sample.sent_at_ms, sample.keydown_at_ms);
        let encode_ms = duration(sample.sent_at_ms, sample.encode_started_at_ms);
        let decode_ms = duration(sample.decode_ended_at_ms, sample.decode_started_at_ms);
        let patch_ms = duration(sample.patch_ended_at_ms, sample.patch_started_at_ms);
        let render_ms = duration(sample.render_ended_at_ms, sample.patch_ended_at_ms);
        let wasm_ms = duration(sample.wasm_ended_at_ms, sample.wasm_started_at_ms);
        let worker_total_ms = duration(sample.worker_ended_at_ms, sample.worker_started_at_ms);
        let round_trip_ms = duration(sample.main_received_at_ms, sample.sent_at_ms);
        let xfer_ms = (round_trip_ms - worker_total_ms).max(0.0);
        let to_worker_ms = xfer_ms / 2.0;
        let from_worker_ms = xfer_ms / 2.0;
        let shell_ms = (worker_total_ms - wasm_ms).max(0.0);
        let total_ms = main_ms + to_worker_ms + from_worker_ms + wasm_ms + shell_ms + decode_ms + patch_ms + render_ms;

        let record = TimingRecord {
            key: sample.char_label.clone(),
            main_ms,
            encode_ms,
            to_worker_ms,
            from_worker_ms,
            wasm_ms,
            shell_ms,
            decode_ms,
            patch_ms,
            render_ms,
            total_ms,
            patch_count: sample.patch_count,
        };

        self.history.push(record);
        if self.history.len() > HISTORY_CAPACITY {
            let drain = self.history.len() - HISTORY_CAPACITY;
            self.history.drain(0..drain);
        }
    }

    pub fn rows_for_view(&self) -> Vec<TimingRecord> {
        let mut rows = Vec::with_capacity(1 + RECENT_VISIBLE.min(self.history.len()));

        if let Some(median) = median_record(&self.history) {
            rows.push(TimingRecord {
                key: "median".to_string(),
                ..median
            });
        }

        let start = self.history.len().saturating_sub(RECENT_VISIBLE);
        for record in self.history[start..].iter().rev() {
            rows.push(record.clone());
        }

        rows
    }
}

fn duration(end_ms: f64, start_ms: f64) -> f64 {
    (end_ms - start_ms).max(0.0)
}

fn median_record(history: &[TimingRecord]) -> Option<TimingRecord> {
    if history.is_empty() {
        return None;
    }

    Some(TimingRecord {
        key: String::new(),
        main_ms: median_f64(history.iter().map(|r| r.main_ms)),
        encode_ms: median_f64(history.iter().map(|r| r.encode_ms)),
        to_worker_ms: median_f64(history.iter().map(|r| r.to_worker_ms)),
        from_worker_ms: median_f64(history.iter().map(|r| r.from_worker_ms)),
        wasm_ms: median_f64(history.iter().map(|r| r.wasm_ms)),
        shell_ms: median_f64(history.iter().map(|r| r.shell_ms)),
        decode_ms: median_f64(history.iter().map(|r| r.decode_ms)),
        patch_ms: median_f64(history.iter().map(|r| r.patch_ms)),
        render_ms: median_f64(history.iter().map(|r| r.render_ms)),
        total_ms: median_f64(history.iter().map(|r| r.total_ms)),
        patch_count: median_u32(history.iter().map(|r| r.patch_count)),
    })
}

fn median_f64(values: impl Iterator<Item = f64>) -> f64 {
    let mut sorted: Vec<f64> = values.collect();
    if sorted.is_empty() {
        return 0.0;
    }
    sorted.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    sorted[sorted.len() / 2]
}

fn median_u32(values: impl Iterator<Item = u32>) -> u32 {
    let mut sorted: Vec<u32> = values.collect();
    if sorted.is_empty() {
        return 0;
    }
    sorted.sort_unstable();
    sorted[sorted.len() / 2]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(char_label: &str, prepare: f64, render: f64) -> UiTimingSample {
        UiTimingSample {
            keydown_at_ms: 100.0,
            encode_started_at_ms: 100.0,
            sent_at_ms: 100.0 + prepare,
            main_received_at_ms: 100.0 + prepare + 1.0,
            decode_started_at_ms: 100.0 + prepare + 1.0,
            decode_ended_at_ms: 100.0 + prepare + 1.1,
            patch_started_at_ms: 100.0 + prepare + 1.1,
            patch_ended_at_ms: 100.0 + prepare + 1.2,
            render_ended_at_ms: 100.0 + prepare + 1.2 + render,
            worker_started_at_ms: 100.0 + prepare + 0.1,
            wasm_started_at_ms: 100.0 + prepare + 0.2,
            wasm_ended_at_ms: 100.0 + prepare + 0.4,
            worker_ended_at_ms: 100.0 + prepare + 0.5,
            char_label: char_label.to_string(),
            patch_count: 1,
        }
    }

    #[test]
    fn xfer_is_round_trip_minus_in_worker() {
        let sample = UiTimingSample {
            keydown_at_ms: 0.0,
            encode_started_at_ms: 9.0,
            sent_at_ms: 10.0,
            main_received_at_ms: 15.0,
            decode_started_at_ms: 15.0,
            decode_ended_at_ms: 15.2,
            patch_started_at_ms: 15.2,
            patch_ended_at_ms: 15.5,
            render_ended_at_ms: 15.9,
            worker_started_at_ms: 10.1,
            wasm_started_at_ms: 10.2,
            wasm_ended_at_ms: 11.2,
            worker_ended_at_ms: 13.1,
            char_label: "a".to_string(),
            patch_count: 1,
        };

        let mut state = TimingState::default();
        state.record(&sample);
        let row = &state.history[0];
        assert_eq!(row.main_ms, 10.0);
        assert_eq!(row.encode_ms, 1.0);
        assert_eq!(row.wasm_ms, 1.0);
        assert_eq!(row.to_worker_ms, 1.0);
        assert_eq!(row.from_worker_ms, 1.0);
        assert_eq!(row.shell_ms, 2.0);
        assert!((row.decode_ms - 0.2).abs() < 1e-9);
        assert!((row.patch_ms - 0.3).abs() < 1e-9);
        assert!((row.render_ms - 0.4).abs() < 1e-9);
    }

    #[test]
    fn caps_recent_rows_at_ten() {
        let mut state = TimingState::default();
        for i in 0..15 {
            state.record(&sample(&format!("k{i}"), 0.5, 0.5));
        }
        let rows = state.rows_for_view();
        assert_eq!(rows.len(), 1 + RECENT_VISIBLE);
        assert_eq!(rows[0].key, "median");
        assert_eq!(rows[1].key, "k14");
        assert_eq!(rows[10].key, "k5");
    }
}
