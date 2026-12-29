/** Process-level rendering policy, shared by browser preparation and encoding. */
export function renderDeviceOptions(device = process.env.ANIM_RENDER_DEVICE) {
  if (device !== undefined && device !== "cpu") {
    throw new Error(`ANIM_RENDER_DEVICE must be cpu or unset, got ${device}`);
  }
  return {
    imageFormat: "png" as const,
    chromiumOptions: {
      gl: device === "cpu" ? "swangle" as const : "egl" as const,
      enableMultiProcessOnLinux: true,
      // Keep a frame less dependent on which tiles this worker drew last.
      ...(device === "cpu" ? {flags: {"disable-gpu-compositing": true, "disable-partial-raster": true}} : {}),
    },
    hardwareAcceleration: device === "cpu" ? "disable" as const : "if-possible" as const,
  };
}
