import { TimeoutLatch, getScheduler } from '../timeoutLatch';

describe('TimeoutLatch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs the callback after the timeout is exhausted', () => {
    const callback = jest.fn();
    const latch = new TimeoutLatch(callback, 3);
    const scheduler = getScheduler();

    scheduler.add(latch);
    jest.advanceTimersByTime(2);
    expect(callback).not.toHaveBeenCalled();
    expect(latch.isDone).toBe(false);

    jest.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(latch.isDone).toBe(true);
  });

  it('does not run the callback after cancel', () => {
    const callback = jest.fn();
    const latch = new TimeoutLatch(callback, 2);

    getScheduler().add(latch);
    latch.cancel();
    jest.advanceTimersByTime(5);

    expect(callback).not.toHaveBeenCalled();
    expect(latch.isDone).toBe(true);
  });

  it('resets remaining time and cancelled state', () => {
    const callback = jest.fn();
    const latch = new TimeoutLatch(callback, 2);

    latch.tick();
    expect(latch.isDone).toBe(false);

    latch.reset();
    expect(latch.isDone).toBe(false);

    getScheduler().add(latch);
    jest.advanceTimersByTime(2);
    expect(callback).toHaveBeenCalledTimes(1);

    const cancelled = new TimeoutLatch(jest.fn(), 2);
    cancelled.cancel();
    expect(cancelled.isDone).toBe(true);
    cancelled.reset();
    expect(cancelled.isDone).toBe(false);
  });

  it('ignores ticks after the latch is done', () => {
    const callback = jest.fn();
    const latch = new TimeoutLatch(callback, 1);

    latch.tick();
    latch.tick();

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('logs callback errors without throwing', () => {
    const error = new Error('boom');
    const latch = new TimeoutLatch(() => {
      throw error;
    }, 1);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    latch.tick();

    expect(spy).toHaveBeenCalledWith('TimeoutLatch callback error:', error);
    spy.mockRestore();
  });

  it('creates a standalone scheduler when window is unavailable', () => {
    const originalWindow = global.window;
    // @ts-expect-error simulate a non-browser runtime
    delete global.window;

    const scheduler = getScheduler();
    expect(scheduler).toBeTruthy();
    expect(getScheduler()).not.toBe(scheduler);

    global.window = originalWindow;
  });

  it('reuses the browser scheduler and stops when empty', () => {
    const first = getScheduler();
    const second = getScheduler();
    expect(first).toBe(second);

    const latch = new TimeoutLatch(jest.fn(), 1);
    first.add(latch);
    first.remove(latch);
    jest.advanceTimersByTime(5);
  });
});
