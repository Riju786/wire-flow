import { useCallback, useRef, useState } from 'react';
import {
    ReactFlow,
    useNodesState,
    useEdgesState,
    addEdge,
    ReactFlowProvider,
    Background,
    Panel,
    type Node,
    type Edge,
    type Connection,
    reconnectEdge,
} from '@xyflow/react';

import '@xyflow/react/dist/style.css';
import './ViewPort.css';

const initialNodes: Node[] = [
    { id: '0', type: 'input', data: { label: 'Start Node' }, position: { x: 250, y: 50 } },
];

let id = 1;
const getId = () => `${id++}`;

function FlowInner() {
    const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
    const [isRunning, setIsRunning] = useState(false);

    const edgeReconnectSuccessful = useRef(true);

    const runExecution = async () => {
        if (isRunning) return;
        setIsRunning(true);

        setNodes((nds) => nds.map(n => ({ ...n, className: '' })));
        setEdges((eds) => eds.map(e => ({ ...e, className: '', animated: false })));


        const incomingCounts = new Map<string, number>();
        nodes.forEach(node => {
            const count = edges.filter(e => e.target === node.id).length;
            incomingCounts.set(node.id, count);
        });

        const completedParents = new Map<string, number>();

        const executeNode = async (nodeId: string, sourceId?: string) => {
            const currentSignals = (completedParents.get(nodeId) || 0) + 1;
            completedParents.set(nodeId, currentSignals);

            const requiredSignals = incomingCounts.get(nodeId) || 0;

            if (sourceId && currentSignals < requiredSignals && nodeId !== nodes[0].id) {
                setEdges((eds) => eds.map(e => (e.source === sourceId && e.target === nodeId) ?
                    { ...e, className: 'edge-waiting', animated: false } : e
                ));
            }

            if (currentSignals < requiredSignals && nodeId !== nodes[0].id) {
                setNodes((nds) => nds.map(n => n.id === nodeId ? { ...n, className: 'node-waiting' } : n));
                return;
            }

            setEdges((eds) => eds.map(e =>
                e.target === nodeId ? { ...e, className: 'edge-running', animated: false } : e
            ));

            setNodes((nds) => nds.map(n => n.id === nodeId ? { ...n, className: 'node-running' } : n));

            console.log('Running node', nodeId);


            await new Promise(res => setTimeout(res, 3500));

            setNodes((nds) => nds.map(n => n.id === nodeId ? { ...n, className: 'node-finished' } : n));

            setEdges((eds) => eds.map(e =>
                e.target === nodeId ? { ...e, className: 'edge-finished', animated: false } : e
            ));

            const outgoingEdges = edges.filter(e => e.source === nodeId);

            if (outgoingEdges.length > 0) {

                // await new Promise(res => setTimeout(res, 600));

                await Promise.all(
                    outgoingEdges.map(edge => executeNode(edge.target, nodeId))
                );
            }
        };

        const startNode = nodes.find((n) => n.data.label === 'Start Node') || nodes[0];
        if (startNode) {
            await executeNode(startNode.id);
        }

        setIsRunning(false);
    };

    const onReconnectStart = useCallback(() => {
        edgeReconnectSuccessful.current = false;
    }, []);

    const onReconnectEnd = useCallback((event: MouseEvent | TouchEvent, edge: Edge) => {
        if (!edgeReconnectSuccessful.current) {
            setEdges((eds) => eds.filter((e) => e.id !== edge.id));
        }
        edgeReconnectSuccessful.current = true;
    }, [setEdges]);

    const onReconnect = useCallback(
        (oldEdge: Edge, newConnection: Connection) => {
            edgeReconnectSuccessful.current = true;
            setEdges((els) => reconnectEdge(oldEdge, newConnection, els))
        },
        [setEdges]
    );

    const onAddNode = useCallback(() => {
        const newId = getId();
        const newNode: Node = {
            id: newId,
            position: { x: Math.random() * 400, y: Math.random() * 400 },
            data: { label: `Node ${newId}` },
        };
        setNodes((nds) => nds.concat(newNode));
    }, [setNodes]);

    const onConnect = useCallback((params: Connection) => {
        setEdges((eds) => addEdge(params, eds));
    }, [setEdges]);

    return (
        <div style={{ width: '100vw', height: '100vh' }}>
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onReconnect={onReconnect}
                onReconnectStart={onReconnectStart}
                onReconnectEnd={onReconnectEnd}
                fitView
            >
                <Background color="#f8fafc" />

                <Panel position="top-left" className="btn-panel">
                    <button className="btn btn-add" onClick={onAddNode}>
                        Add Node
                    </button>
                    <button
                        className="btn btn-run"
                        onClick={runExecution}
                        disabled={isRunning}
                    >
                        {isRunning ? 'Running ...' : 'Run Pipeline'}
                    </button>
                </Panel>
            </ReactFlow>
        </div>
    );
}

export default function ViewPort() {
    return (
        <ReactFlowProvider>
            <FlowInner />
        </ReactFlowProvider>
    );
}