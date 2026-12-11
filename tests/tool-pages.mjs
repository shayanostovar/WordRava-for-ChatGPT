export async function readAllTools(client) {
  const tools=[], cursors=new Set();let cursor;
  do {
    const page=await client.listTools(cursor?{cursor}:{});
    tools.push(...page.tools);cursor=page.nextCursor;
    if(cursor) {
      if(cursors.has(cursor)||cursors.size>=100)throw new Error('Invalid tools/list pagination');
      cursors.add(cursor);
    }
  } while(cursor);
  return tools;
}
