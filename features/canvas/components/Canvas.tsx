"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  type Edge,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import type { Schema } from "@/shared/schema/types";
import { buildGraph } from "@/features/canvas/lib/layout";
import { findOrphanTables } from "@/features/canvas/lib/graph";
import { TableNode } from "./TableNode";
import { FKEdge } from "./FKEdge";
import { Toolbar } from "./Toolbar";
import { CanvasTitle } from "./CanvasTitle";
import { SchemaGraphLegend } from "./SchemaGraphLegend";
import { TablesSidebar } from "./TablesSidebar";

// React Flow is MIT — we hide their attribution per the proOption; this is
// permitted by the license. Credit lives in the project README.
const PRO_OPTIONS = { hideAttribution: true };

const nodeTypes = { tableNode: TableNode };
const edgeTypes = { fkEdge: FKEdge };

export function Canvas({
  schema,
  projectName,
  savedPositions,
  flaggedTables,
  flaggedColumns,
}: {
  schema: Schema;
  projectName: string;
  savedPositions?: Record<string, { x: number; y: number }>;
  flaggedTables?: string[];
  flaggedColumns?: string[];
}) {
  const orphanTables = useMemo(() => findOrphanTables(schema), [schema]);
  const flaggedSet = useMemo(
    () => new Set(flaggedTables ?? []),
    [flaggedTables],
  );
  const flaggedColSet = useMemo(
    () => new Set(flaggedColumns ?? []),
    [flaggedColumns],
  );

  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  // Bumping this forces buildGraph to ignore saved positions and re-layout.
  const [layoutTick, setLayoutTick] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const positions = layoutTick > 0 ? undefined : savedPositions;
    buildGraph(schema, {
      flaggedTables: flaggedSet,
      orphanTables,
      flaggedColumns: flaggedColSet,
      savedPositions: positions,
    }).then(({ nodes, edges }) => {
      if (!cancelled) {
        setNodes(nodes as unknown as Node[]);
        setEdges(edges as unknown as Edge[]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [schema, savedPositions, flaggedSet, orphanTables, flaggedColSet, layoutTick]);

  const tableCount = schema.tables.length;
  const columnCount = schema.tables.reduce(
    (n, t) => n + t.columns.length,
    0,
  );

  function onNodesChange(changes: NodeChange[]) {
    setNodes((nds) => applyNodeChanges(changes, nds));
  }

  const onAutoLayout = useCallback(() => {
    setLayoutTick((t) => t + 1);
  }, []);

  return (
    <ReactFlowProvider>
      <div className="relative h-full w-full">
        <CanvasTitle
          projectName={projectName}
          tableCount={tableCount}
          columnCount={columnCount}
          schemaHash={schema.meta.hash}
        />
        <ReactFlow
          key={schema.meta.hash}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.2}
          maxZoom={1.6}
          proOptions={PRO_OPTIONS}
          panOnScroll
          selectionOnDrag
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={16}
            size={1}
            color="rgba(255,255,255,0.04)"
          />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => {
              const d = n.data as { flagged?: boolean; orphan?: boolean } | undefined;
              if (d?.orphan) return "rgba(255,32,71,0.55)";
              if (d?.flagged) return "rgba(255,128,31,0.55)";
              return "rgba(255,255,255,0.55)";
            }}
            maskColor="rgba(0,0,0,0.72)"
            className="!bg-[var(--color-surface-card)] !border !border-[var(--color-hairline-strong)] !rounded-md"
            style={{ width: 168, height: 112 }}
          />
          <Toolbar
            schema={schema}
            onAutoLayout={onAutoLayout}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((o) => !o)}
          />
          <TablesSidebar
            tables={schema.tables}
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            flaggedTables={flaggedSet}
            orphanTables={orphanTables}
          />
          <SchemaGraphLegend />
        </ReactFlow>
      </div>
    </ReactFlowProvider>
  );
}
