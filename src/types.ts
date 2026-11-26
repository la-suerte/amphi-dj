/** Per-frame lighting / music state computed by game/Mood.ts and read by every scene module. */
export interface Mood {
  roomLevel: number; // 0..1 house lights
  beamLevel: number; // 0..1 concert beams
  rim: number; // 0..1 DJ backlight
  haze: number; // 0..1 fog amount
  beat: number; // 0..1 pulse on the beat
  beatPhase: number; // 0..1 position inside the current beat
  strobe: number; // 0 or 1 (always 0 when "reduce flashing" is on)
  energy: number; // 0..1 crowd energy
  laser: number; // 0..1 laser fan amount
}
