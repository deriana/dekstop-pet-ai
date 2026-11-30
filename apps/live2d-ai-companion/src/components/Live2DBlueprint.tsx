import { useState } from "react";
import { clamp } from "../utils/animation";

export interface Live2DBlueprintProps {
  modelName: string;
  liveParams: Record<string, number>;
  overrides: Record<string, number>;
  activeExpression: string | null;
  overrideCount: number;
}

function readNum(
  overrides: Record<string, number>,
  liveParams: Record<string, number>,
  key: string,
  fallback: number,
): number {
  if (typeof overrides[key] === "number") return overrides[key];
  if (typeof liveParams[key] === "number") return liveParams[key];
  return fallback;
}

/**
 * Schematic Blueprint / Rigging Visualizer for the active Live2D model.
 * Renders HitArea bounds, head/body angles, eye gaze/blink, mouth openness,
 * and breath telemetry in real time without duplicating heavy WebGL contexts.
 */
export function Live2DBlueprint({
  modelName,
  liveParams,
  overrides,
  activeExpression,
  overrideCount,
}: Live2DBlueprintProps) {
  const [showGrid, setShowGrid] = useState(true);
  const [showHitAreas, setShowHitAreas] = useState(true);
  const [showTelemetry, setShowTelemetry] = useState(true);

  const angleX = clamp(readNum(overrides, liveParams, "ParamAngleX", 0), -30, 30);
  const angleY = clamp(readNum(overrides, liveParams, "ParamAngleY", 0), -30, 30);
  const angleZ = clamp(readNum(overrides, liveParams, "ParamAngleZ", 0), -30, 30);
  const bodyX = clamp(readNum(overrides, liveParams, "ParamBodyAngleX", 0), -10, 10);
  const eyeX = clamp(readNum(overrides, liveParams, "ParamEyeBallX", 0), -1, 1);
  const eyeY = clamp(readNum(overrides, liveParams, "ParamEyeBallY", 0), -1, 1);
  const eyeLOpen = clamp(readNum(overrides, liveParams, "ParamEyeLOpen", 1), 0, 1);
  const eyeROpen = clamp(readNum(overrides, liveParams, "ParamEyeROpen", 1), 0, 1);
  const mouthOpen = clamp(readNum(overrides, liveParams, "ParamMouthOpenY", 0), 0, 1);
  const mouthForm = clamp(readNum(overrides, liveParams, "ParamMouthForm", 0.2), -1, 1);
  const breath = clamp(readNum(overrides, liveParams, "ParamBreath", 0.5), 0, 1);

  const headOffsetX = (angleX / 30) * 14 + (bodyX / 10) * 4;
  const headOffsetY = (-angleY / 30) * 10 - breath * 2.5;
  const torsoOffsetX = (bodyX / 10) * 8;
  const torsoScaleY = 1 + breath * 0.035;

  const eyeHeightL = Math.max(1.5, eyeLOpen * 12);
  const eyeHeightR = Math.max(1.5, eyeROpen * 12);
  const pupilOffsetX = eyeX * 4.5;
  const pupilOffsetY = -eyeY * 3.5;

  const mouthH = 2 + mouthOpen * 11;
  const smileCurve = mouthForm * 5;

  return (
    <div className="dash-card">
      <div className="dash-card-head-row">
        <div>
          <h3 style={{ margin: 0 }}>Blueprint &amp; Rigging Visualizer</h3>
          <p className="dash-muted" style={{ margin: "4px 0 0" }}>
            Skema blueprint live untuk <strong>{modelName}</strong> — bergerak otomatis
            mengikuti tracking, kedipan, napas, maupun slider Parameter Tester.
          </p>
        </div>
        <div className="dash-row-actions">
          <button
            type="button"
            className={`dash-chip-btn ${showGrid ? "is-active" : ""}`}
            onClick={() => setShowGrid((v) => !v)}
          >
            Grid
          </button>
          <button
            type="button"
            className={`dash-chip-btn ${showHitAreas ? "is-active" : ""}`}
            onClick={() => setShowHitAreas((v) => !v)}
          >
            HitArea
          </button>
          <button
            type="button"
            className={`dash-chip-btn ${showTelemetry ? "is-active" : ""}`}
            onClick={() => setShowTelemetry((v) => !v)}
          >
            Telemetry
          </button>
        </div>
      </div>

      <div
        style={{
          background: "#071426",
          border: "1px solid rgba(56, 189, 248, 0.28)",
          borderRadius: 12,
          overflow: "hidden",
          position: "relative",
        }}
      >
        <svg
          viewBox="0 0 460 250"
          width="100%"
          height="240"
          role="img"
          aria-label="Live2D Character Blueprint Schematic"
          style={{ display: "block" }}
        >
          <defs>
            <pattern id="bp-grid-sm" width="16" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke="rgba(56, 189, 248, 0.08)"
                strokeWidth="0.7"
              />
            </pattern>
            <pattern id="bp-grid-lg" width="64" height="64" patternUnits="userSpaceOnUse">
              <rect width="64" height="64" fill="url(#bp-grid-sm)" />
              <path
                d="M 64 0 L 0 0 0 64"
                fill="none"
                stroke="rgba(56, 189, 248, 0.16)"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          {showGrid && <rect width="460" height="250" fill="url(#bp-grid-lg)" />}

          {/* Center Crosshair Axes */}
          <line
            x1="230"
            y1="10"
            x2="230"
            y2="240"
            stroke="rgba(56, 189, 248, 0.16)"
            strokeDasharray="4 4"
          />
          <line
            x1="40"
            y1="125"
            x2="420"
            y2="125"
            stroke="rgba(56, 189, 248, 0.16)"
            strokeDasharray="4 4"
          />

          {/* HitArea Bounding Boxes */}
          {showHitAreas && (
            <g>
              <rect
                x="156"
                y="26"
                width="148"
                height="108"
                rx="8"
                fill="rgba(56, 189, 248, 0.04)"
                stroke="rgba(56, 189, 248, 0.45)"
                strokeDasharray="5 4"
              />
              <text
                x="162"
                y="38"
                fill="rgba(125, 211, 252, 0.85)"
                fontSize="9"
                fontFamily="monospace"
              >
                HIT_AREA: HEAD
              </text>

              <rect
                x="144"
                y="138"
                width="172"
                height="92"
                rx="8"
                fill="rgba(244, 114, 182, 0.03)"
                stroke="rgba(244, 114, 182, 0.42)"
                strokeDasharray="5 4"
              />
              <text
                x="150"
                y="150"
                fill="rgba(249, 168, 212, 0.85)"
                fontSize="9"
                fontFamily="monospace"
              >
                HIT_AREA: BODY
              </text>
            </g>
          )}

          {/* Torso / Shoulders Wireframe */}
          <g transform={`translate(${230 + torsoOffsetX}, 190) scale(1, ${torsoScaleY})`}>
            <path
              d="M -52 38 C -46 -4, -30 -24, -14 -28 L 14 -28 C 30 -24, 46 -4, 52 38 Z"
              fill="rgba(14, 165, 233, 0.1)"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            {/* Neck & Spine Bone */}
            <line x1="0" y1="-44" x2="0" y2="28" stroke="#7dd3fc" strokeWidth="1.2" strokeDasharray="3 2" />
            <circle cx="0" cy="-26" r="3.5" fill="#071426" stroke="#38bdf8" strokeWidth="1.5" />
            <circle cx="0" cy="4" r="3.5" fill="#071426" stroke="#f472b6" strokeWidth="1.5" />
          </g>

          {/* Head Rigging Wireframe */}
          <g transform={`translate(${230 + headOffsetX}, ${90 + headOffsetY}) rotate(${angleZ})`}>
            {/* Outer Head Contour */}
            <rect
              x="-42"
              y="-46"
              width="84"
              height="92"
              rx="36"
              fill="rgba(56, 189, 248, 0.08)"
              stroke="#7dd3fc"
              strokeWidth="1.7"
            />
            {/* Ears / Side Guides */}
            <path d="M -43 -4 C -50 -4, -50 12, -42 12" fill="none" stroke="#38bdf8" strokeWidth="1.3" />
            <path d="M 43 -4 C 50 -4, 50 12, 42 12" fill="none" stroke="#38bdf8" strokeWidth="1.3" />

            {/* Facial Center Guide */}
            <line
              x1={(angleX / 30) * 12}
              y1="-42"
              x2={(angleX / 30) * 12}
              y2="42"
              stroke="rgba(56, 189, 248, 0.28)"
              strokeDasharray="2 3"
            />

            {/* Left Eye */}
            <g transform={`translate(${-16 + (angleX / 30) * 6}, ${-4 + (-angleY / 30) * 4})`}>
              <rect
                x="-10"
                y={-eyeHeightL / 2}
                width="20"
                height={eyeHeightL}
                rx="5"
                fill="rgba(7, 20, 38, 0.9)"
                stroke="#38bdf8"
                strokeWidth="1.4"
              />
              {eyeLOpen > 0.18 && (
                <circle
                  cx={pupilOffsetX}
                  cy={pupilOffsetY}
                  r={Math.min(4.2, eyeHeightL * 0.38)}
                  fill="#bae6fd"
                />
              )}
            </g>

            {/* Right Eye */}
            <g transform={`translate(${16 + (angleX / 30) * 6}, ${-4 + (-angleY / 30) * 4})`}>
              <rect
                x="-10"
                y={-eyeHeightR / 2}
                width="20"
                height={eyeHeightR}
                rx="5"
                fill="rgba(7, 20, 38, 0.9)"
                stroke="#38bdf8"
                strokeWidth="1.4"
              />
              {eyeROpen > 0.18 && (
                <circle
                  cx={pupilOffsetX}
                  cy={pupilOffsetY}
                  r={Math.min(4.2, eyeHeightR * 0.38)}
                  fill="#bae6fd"
                />
              )}
            </g>

            {/* Mouth */}
            <g transform={`translate(${(angleX / 30) * 6}, ${22 + (-angleY / 30) * 3})`}>
              {mouthOpen > 0.08 ? (
                <ellipse
                  cx="0"
                  cy="0"
                  rx="8"
                  ry={mouthH / 2}
                  fill="rgba(244, 114, 182, 0.25)"
                  stroke="#f472b6"
                  strokeWidth="1.5"
                />
              ) : (
                <path
                  d={`M -9 0 Q 0 ${smileCurve} 9 0`}
                  fill="none"
                  stroke="#f472b6"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              )}
            </g>
          </g>

          {/* Telemetry Overlay */}
          {showTelemetry && (
            <g fontFamily="monospace" fontSize="9.5" fill="#7dd3fc">
              <text x="12" y="20">
                BLUEPRINT // {modelName.toUpperCase()}
              </text>
              <text x="12" y="34" fill="#94a3b8">
                EXPR: {activeExpression ?? "Default"} | OVERRIDES: {overrideCount}
              </text>

              <text x="12" y="216" fill="#94a3b8">
                ANGLE X:{angleX.toFixed(1)} Y:{angleY.toFixed(1)} Z:{angleZ.toFixed(1)}
              </text>
              <text x="12" y="232" fill="#94a3b8">
                BODY_X:{bodyX.toFixed(1)} BREATH:{breath.toFixed(2)}
              </text>

              <text x="316" y="216" fill="#94a3b8">
                EYE X:{eyeX.toFixed(2)} Y:{eyeY.toFixed(2)}
              </text>
              <text x="316" y="232" fill="#94a3b8">
                L:{eyeLOpen.toFixed(2)} R:{eyeROpen.toFixed(2)} MOUTH:{mouthOpen.toFixed(2)}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
