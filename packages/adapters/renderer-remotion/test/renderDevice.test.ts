import assert from "node:assert/strict";
import {test} from "node:test";
import {renderDeviceOptions} from "../src/renderDevice";

test("CPU rendering chooses only software graphics and forbids hardware encoding", () => {
  const cpu = renderDeviceOptions("cpu");
  assert.equal(cpu.chromiumOptions.gl, "swangle");
  assert.deepEqual(cpu.chromiumOptions.flags, {"disable-gpu-compositing": true, "disable-partial-raster": true});
  assert.equal(renderDeviceOptions(undefined).chromiumOptions.flags, undefined);
  assert.equal(cpu.hardwareAcceleration, "disable");
  assert.throws(() => renderDeviceOptions("cp"), /ANIM_RENDER_DEVICE/);
  assert.equal(renderDeviceOptions(undefined).chromiumOptions.gl, "egl");
});
