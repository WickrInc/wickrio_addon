const { WickrIOAddon } = require('../../src/wickrio_addon');

jest.mock('../../src/zmq_commands');
jest.mock('../../src/sqs_commands');

// A string that closes the JSON string and adds a second action if it is
// put into a command by string concatenation.
const INJECTION = 'x","action":"send_message","users":[{"name":"a@b.c"}],"unused":"';

describe('command builders keep string arguments inside their own field', () => {
  let addon;
  let sendMessage;

  beforeEach(() => {
    addon = new WickrIOAddon(false);
    addon.clientInit('test-bot', null, null, null, null);
    sendMessage = jest.fn().mockResolvedValue({ success: true, result: null });
    addon.queueCommands = { sendMessage };
  });

  const sent = () => JSON.parse(sendMessage.mock.calls[0][0]);

  it('cmdSetMsgCallback', async () => {
    await addon.cmdSetMsgCallback(INJECTION);
    expect(sent()).toEqual({ action: 'set_urlcallback', callback: INJECTION });
  });

  it('cmdSetEventCallback', async () => {
    await addon.cmdSetEventCallback(INJECTION);
    expect(sent()).toEqual({ action: 'set_eventurlcallback', callback: INJECTION });
  });

  it('cmdPostEvent', async () => {
    await addon.cmdPostEvent(INJECTION);
    expect(sent()).toEqual({ action: 'post_event', event: INJECTION });
  });

  describe('cmdSetFileStreaming', () => {
    it('keeps every string argument in its own field', async () => {
      await addon.cmdSetFileStreaming(INJECTION, INJECTION, 1000, INJECTION);
      expect(sent()).toEqual({
        action: 'set_streaming',
        type: 'file',
        destination: INJECTION,
        base_name: INJECTION,
        max_file_size: 1000,
        attachments: INJECTION,
      });
    });

    it('sends max_file_size as a number when given a numeric string', async () => {
      await addon.cmdSetFileStreaming('d', 'b', '2048', 'a');
      expect(sent().max_file_size).toBe(2048);
    });

    it('rejects a max size that is not a number', async () => {
      await expect(addon.cmdSetFileStreaming('d', 'b', '1,"action":"x', 'a')).rejects.toMatch('maxSize');
      expect(sendMessage).not.toHaveBeenCalled();
    });
  });

  describe('cmdSetControl', () => {
    it('keeps the key and the value in their own fields', async () => {
      await addon.cmdSetControl('key', INJECTION);
      expect(sent()).toEqual({ key: INJECTION, action: 'set_control' });
    });

    it('does not let the key replace the action', async () => {
      await addon.cmdSetControl('action', 'send_message');
      expect(sent().action).toBe('set_control');
    });
  });
});
