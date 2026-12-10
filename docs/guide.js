// Original viewer logic: MIT. Original guide text and pseudocode: CC BY 4.0.
// XNU excerpts: see licenses/THIRD_PARTY_NOTICES.md.
'use strict';

const source = 'https://github.com/apple-oss-distributions/xnu/blob/xnu-12377.1.9/';

const lookup = {
  name: '查 PID 缓存',
  space: '用户态 · libsyscall',
  description: 'ARM64 的 getpid 汇编封装先读 __current_pid。缓存值为正数时直接返回，值为零或负数时才走系统调用路径。',
  excerpt: [
    'ldr     w0, [x9]',
    'cmp     w0, #0',
    'b.le    L_notcached',
    'ret',
  ],
  file: 'libsyscall/custom/__getpid.s#L159-L166',
};

const paths = {
  miss: [
    lookup,
    {
      name: '执行 SVC 指令',
      space: '用户态 · 进入内核',
      description: '宏把系统调用号写入 x16，再执行 svc。getpid 在 BSD 系统调用表中的编号是 20，svc 的立即数使用 SWI_SYSCALL。',
      excerpt: ['mov   x16, #(num)', 'svc   #SWI_SYSCALL'],
      file: 'libsyscall/custom/SYS.h#L451-L454',
      extra: ['查看编号 20', 'bsd/kern/syscalls.master#L65'],
    },
    {
      name: '分到 BSD 路径',
      space: '内核态 · ARM64 异常处理',
      description: 'SVC_64 异常进入 handle_svc()。它从保存的寄存器状态读出调用号。普通非负调用号走 BSD 分支，并把当前线程关联的进程传入 unix_syscall()。',
      excerpt: [
        'p = get_bsdthreadtask_info(thread);',
        'assert(p);',
        'unix_syscall(state, thread, p);',
      ],
      file: 'osfmk/arm64/sleh.c#L2291-L2334',
      extra: ['查看 SVC_64 分派', 'osfmk/arm64/sleh.c#L868-L875'],
    },
    {
      name: '查表调用实现',
      space: '内核态 · BSD 分派',
      description: 'unix_syscall() 用调用号索引 sysent，由表项的 sy_call 调用实际函数。getpid 没有用户参数，其表项由构建脚本根据 syscalls.master 生成。',
      pseudocode: [
        '如果调用号超出表范围，使用无效调用表项',
        '根据调用号找到对应表项',
        '调用该表项指定的处理函数',
      ],
      file: 'bsd/dev/arm/systemcalls.c#L90-L123',
      extra: ['查看 sy_call 调用', 'bsd/dev/arm/systemcalls.c#L181'],
    },
    {
      name: '读取当前 PID',
      space: '内核态 · BSD 进程',
      description: '内核实现把 PID 写入 retval，C 函数的返回值 0 表示调用成功。分派层随后把整数结果放进保存的 x0，供返回用户态使用。',
      excerpt: ['*retval = proc_getpid(p);', 'return 0;'],
      file: 'bsd/kern/kern_prot.c#L155-L159',
      extra: ['查看 x0 回填', 'bsd/dev/arm/systemcalls.c#L510-L523'],
    },
    {
      name: '尝试缓存并返回',
      space: '用户态 · libsyscall',
      description: '回到用户态之后，仅当缓存槽仍为零时才尝试写入刚拿到的 PID。即使别的线程抢先写入，本次调用也可返回已经拿到的 PID。',
      excerpt: [
        'ldxr    w10, [x9]',
        'cbnz    w10, L_done',
        'stxr    wzr, w0, [x9]',
        'L_done:',
        'ret',
      ],
      file: 'libsyscall/custom/__getpid.s#L166-L171',
    },
  ],
  hit: [
    lookup,
    {
      name: '直接返回 PID',
      space: '用户态 · libsyscall',
      description: 'ldr 已把缓存 PID 放入 w0。值为正数时条件跳转不成立，ret 直接返回给调用者，整个过程留在用户态。',
      excerpt: ['cmp     w0, #0', 'b.le    L_notcached', 'ret'],
      file: 'libsyscall/custom/__getpid.s#L159-L165',
    },
  ],
};

const list = document.querySelector('#steps');
const detail = document.querySelector('#step-detail');
const meta = document.querySelector('#trace-meta');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
let mode = 'miss';

function element(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
}

function link(label, file) {
  const anchor = element('a', label);
  anchor.href = source + file;
  return anchor;
}

function showStep(index) {
  const step = paths[mode][index];
  for (const [i, button] of [...list.querySelectorAll('button')].entries()) {
    if (i === index) {
      button.setAttribute('aria-current', 'step');
    } else {
      button.removeAttribute('aria-current');
    }
  }

  const pre = document.createElement('pre');
  pre.tabIndex = 0;
  const exampleLabel = step.pseudocode ? '流程伪代码' : '源码节选';
  pre.setAttribute('aria-label', exampleLabel);
  pre.append(element('code', (step.pseudocode ?? step.excerpt).join('\n')));
  detail.replaceChildren(
    element('h3', step.name),
    element('p', step.description),
    element('small', exampleLabel),
    pre,
    link(step.file.replace(/#L/, ' · L'), step.file),
  );
  if (step.extra) {
    detail.append(element('br', ''), link(...step.extra));
  }
}

function showPath(nextMode) {
  mode = nextMode;
  for (const button of modeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }
  meta.textContent = mode === 'miss' ? '用户态 → 内核态 → 用户态' : '全程用户态';
  list.replaceChildren(...paths[mode].map((step, index) => {
    const item = document.createElement('li');
    const button = element('button', step.name);
    button.type = 'button';
    button.append(element('span', step.space));
    button.addEventListener('click', () => showStep(index));
    item.append(button);
    return item;
  }));
  showStep(0);
}

for (const button of modeButtons) {
  button.addEventListener('click', () => showPath(button.dataset.mode));
}
showPath(mode);
