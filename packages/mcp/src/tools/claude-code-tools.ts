import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp';
import {
  ticketService,
  reasoningService,
  userStoryRepo,
  commentRepo,
  changelogRepo,
} from '@decidr-code/core';
import type { NewReasoning } from '@decidr-code/core';

// Tools that let the calling editor agent (e.g. Claude Code) do the thinking itself,
// so the board needs no model API key of its own.

const nodeTypes = ['problem', 'investigation', 'discovery', 'root_cause', 'decision', 'chosen', 'rejected', 'ruled_out'] as const;
const phases = ['Intake', 'Scan', 'Research', 'Analysis', 'Architecture', 'Alternatives', 'Implementation', 'Edge cases', 'Validation'] as const;

type Node = { id: string; label: string; type: (typeof nodeTypes)[number]; detail?: string; children?: Node[] };
const treeNode: z.ZodType<Node> = z.lazy(() =>
  z.object({
    id: z.string(),
    label: z.string(),
    type: z.enum(nodeTypes),
    detail: z.string().optional(),
    children: z.array(treeNode).optional(),
  })
);

const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] });

export async function ticketContext(id: string): Promise<string | null> {
  const ticket = await ticketService.getTicketDetail(id);
  if (!ticket) return null;
  const [story, comments, reasoning] = await Promise.all([
    userStoryRepo.findByTicket(id),
    commentRepo.findByTicket(id),
    reasoningService.getReasoning(id),
  ]);
  return JSON.stringify({ ticket, story, comments, reasoning }, null, 2);
}

export function registerClaudeCodeTools(server: McpServer): void {
  server.tool(
    'get-ticket',
    'Get one ticket with its description, user story, comments and saved reasoning',
    { id: z.string().describe('Ticket ID (e.g. DC-A3F9X)') },
    async ({ id }) => text((await ticketContext(id)) ?? `Ticket ${id} not found.`)
  );

  server.tool(
    'save-reasoning',
    'Save a decision tree you produced for a ticket (shown in the board\'s reasoning view)',
    {
      ticketId: z.string(),
      summary: z.string().describe('One-sentence decision summary'),
      confidence: z.number().min(0).max(1),
      tree: treeNode.describe('Root node, usually type "problem"'),
      logs: z
        .array(
          z.object({
            step: z.number().int(),
            phase: z.enum(phases),
            action: z.string(),
            reasoning: z.string(),
            durationMs: z.number().int().default(0),
          })
        )
        .default([]),
      author: z.string().default('Claude Code'),
    },
    async ({ ticketId, author, ...input }) => {
      if (!(await ticketService.getTicketDetail(ticketId))) return text(`Ticket ${ticketId} not found.`);
      const saved = await reasoningService.saveReasoning(ticketId, { ...input, timeMs: 0 } as NewReasoning);
      await changelogRepo.append(ticketId, `Reasoning saved by ${author}`, author);
      return text(`Reasoning saved. Confidence: ${Math.round(saved.confidence * 100)}%\n${saved.summary}`);
    }
  );

  server.tool(
    'set-user-story',
    'Create or replace the user story on a ticket ("As a <role>, I want <want>, so that <benefit>")',
    {
      ticketId: z.string(),
      role: z.string(),
      want: z.string(),
      benefit: z.string(),
      acceptanceCriteria: z.string().describe('One criterion per line'),
      files: z.array(z.string()).optional().describe('Files the story touches'),
    },
    async ({ ticketId, ...story }) => {
      if (!(await ticketService.getTicketDetail(ticketId))) return text(`Ticket ${ticketId} not found.`);
      const saved = await userStoryRepo.upsert(ticketId, story);
      return text(JSON.stringify(saved, null, 2));
    }
  );
}
