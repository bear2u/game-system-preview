// 네트워크 지연과 클라이언트 측 예측을 흉내 내는 시뮬레이션.

export function createChannel({ latency = 0 } = {}) {
  let queue = [];
  return {
    send(msg) { queue.push({ msg, wait: latency }); },
    // 한 프레임 진행하고 이번 프레임에 도착한 메시지를 돌려준다
    tick() {
      const arrived = [];
      queue = queue.filter((item) => {
        item.wait -= 1;
        if (item.wait <= 0) { arrived.push(item.msg); return false; }
        return true;
      });
      return arrived;
    },
  };
}

export function createPredictedClient({ initial, apply, predict }) {
  let state = { ...initial };
  let pending = [];
  return {
    get state() { return state; },
    input(inp) {
      pending.push(inp);
      if (predict) state = apply(state, inp);
    },
    // 서버 상태를 정답으로 받고, 서버가 아직 처리하지 않은 입력을 다시 적용한다
    receive({ ackSeq, state: serverState }) {
      pending = pending.filter((i) => i.seq > ackSeq);
      state = { ...serverState };
      if (predict) for (const i of pending) state = apply(state, i);
    },
  };
}
