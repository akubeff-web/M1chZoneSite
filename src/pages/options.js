export const textChannels = (data) =>
  data.channels.filter((c) => c.kind === 'text').map((c) => ({ id: c.id, label: `# ${c.name}` }));

export const categories = (data) =>
  data.channels.filter((c) => c.kind === 'category').map((c) => ({ id: c.id, label: c.name }));

export const roleOptions = (data, { assignableOnly = false } = {}) =>
  data.roles.map((r) => ({
    id: r.id,
    label: assignableOnly && !r.assignable ? `${r.name} (выше роли бота)` : r.name,
    disabled: assignableOnly && !r.assignable,
  }));

export const channelName = (data, id) => data.channels.find((c) => c.id === id)?.name;
