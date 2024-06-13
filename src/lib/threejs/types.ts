import { BufferGeometry } from "three";

export interface ObjectData {
    geometry: BufferGeometry;
}

export interface ModelGLTF<Nodes, Materials> {
    nodes: Nodes;
    materials: Materials;
}