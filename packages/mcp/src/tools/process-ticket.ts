import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp';
import { ticketContext } from './claude-code-tools';

const schema = z.object({
  ticketId: z.string().describe('Ticket ID to analyze'),
});

// No model call here: the editor agent calling this tool does the analysis and
// stores it with save-reasoning, so no API key is needed.
export function registerProcessTicket(server: McpServer): void {
  server.tool(
    'process-ticket',
    'Get a ticket ready for analysis. Returns its full context; analyze it, then call save-reasoning with the decision tree',
    schema.shape,
    async ({ ticketId }) => {
      const ctx = await ticketContext(ticketId);
      if (!ctx) return { content: [{ type: 'text', text: `Ticket ${ticketId} not found.` }] };
      return {
        content: [
          {
            type: 'text',
            text:
              `${ctx}\n\nAnalyze this ticket as a senior engineer, then call save-reasoning with:\n` +
              '- summary: one-sentence decision\n- confidence: 0-1\n' +
              '- tree: root "problem" node; children use investigation, discovery, root_cause, decision, chosen, rejected, ruled_out\n' +
              '- logs: steps through the phases Intake, Scan, Research, Analysis, Architecture, Alternatives, Implementation, Edge cases, Validation',
          },
        ],
      };
    }
  );
}
