// 传送带显式弯道：几何与方向工具（服务端模拟与客户端渲染共用）
// turn: 0=直行, 1=左拐, 2=右拐；dir 始终表示进入本格时的行进方向
export const BELT_TURN_STRAIGHT = 0;
export const BELT_TURN_LEFT = 1;
export const BELT_TURN_RIGHT = 2;
export const BELT_LANE_OFFSET = 0.205;

export function normalizeBeltTurn(v) {
  const n = Number(v);
  if (n === BELT_TURN_LEFT) return BELT_TURN_LEFT;
  if (n === BELT_TURN_RIGHT) return BELT_TURN_RIGHT;
  return BELT_TURN_STRAIGHT;
}

export function normalizeDir(dir) {
  return ((Math.round(Number(dir) || 0) % 4) + 4) % 4;
}

export function beltExitDir(dir, turn) {
  const d = normalizeDir(dir);
  const t = normalizeBeltTurn(turn);
  if (t === BELT_TURN_LEFT) return (d + 3) % 4;
  if (t === BELT_TURN_RIGHT) return (d + 1) % 4;
  return d;
}

// 局部坐标：+x 为进入方向，+y 为面向前进方向的右侧；lane 0=左侧轨道，1=右侧轨道
// 返回位置 (x,y) 与单位切线 (tx,ty)，p 为 0..1 的格内进度
export function beltLanePoint(turn, lane, p) {
  const t = normalizeBeltTurn(turn);
  const l = lane === 1 ? 1 : 0;
  const off = l === 1 ? BELT_LANE_OFFSET : -BELT_LANE_OFFSET;
  const q = Math.max(0, Math.min(1, Number(p) || 0));
  if (t === BELT_TURN_STRAIGHT) {
    return { x: -0.5 + q, y: off, tx: 1, ty: 0 };
  }
  if (t === BELT_TURN_LEFT) {
    const cx = -0.5, cy = -0.5;
    const r = 0.5 + off;
    const th = (Math.PI / 2) * (1 - q);
    return {
      x: cx + r * Math.cos(th),
      y: cy + r * Math.sin(th),
      tx: Math.sin(th),
      ty: -Math.cos(th),
    };
  }
  const cx = -0.5, cy = 0.5;
  const r = 0.5 - off;
  const th = -Math.PI / 2 + (Math.PI / 2) * q;
  return {
    x: cx + r * Math.cos(th),
    y: cy + r * Math.sin(th),
    tx: -Math.sin(th),
    ty: Math.cos(th),
  };
}

// 把传送带局部坐标变换到世界坐标
export function beltLocalToWorld(e, x, y) {
  const d = normalizeDir(e.dir);
  let rx = x, ry = y;
  if (d === 1) { rx = -y; ry = x; }
  else if (d === 2) { rx = -x; ry = -y; }
  else if (d === 3) { rx = y; ry = -x; }
  return { x: e.x + 0.5 + rx, y: e.y + 0.5 + ry };
}

export function beltItemWorldPoint(e, lane, p) {
  const pt = beltLanePoint(e.beltTurn, lane, p);
  const w = beltLocalToWorld(e, pt.x, pt.y);
  return { x: w.x, y: w.y, angle: Math.atan2(pt.ty, pt.tx) };
}