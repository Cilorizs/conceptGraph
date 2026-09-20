import {expect, test} from "vitest";
import {PendingModifStorer } from "./pendingModifStorer"

test('no pending modif', () => {
    let p = new PendingModifStorer();

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add node', () => {
    let p = new PendingModifStorer();

    p.addNode(2);
    p.addNode(3);
    p.addNode(4);

    let expected = {
        nodes : { add : [2, 3, 4], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add node and remove different', () => {
    let p = new PendingModifStorer();

    p.addNode(2);
    p.removeNode(1);

    let expected = {
        nodes : { add : [2], remove : [1], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add node and remove same', () => {
    let p = new PendingModifStorer();

    p.addNode(2);
    p.removeNode(2);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('modify', () => {
    let p = new PendingModifStorer();

    p.modifyNode({ id : 2, type : "md", data : "foo", tags: "", class : "sub" })

    let expected = {
        nodes : { add : [], remove : [], modify : [{ id : 2, type : "md", data : "foo", tags: "", class : "sub"} ]},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add and modify', () => {
    let p = new PendingModifStorer();

    p.addNode(2);
    p.modifyNode({ id : 2, type : "md", data : "foo", tags: "", class : "sub" })

    let expected = {
        nodes : { add : [2], remove : [], modify : [{ id : 2, type : "md", data : "foo", tags: "", class : "sub"} ]},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('modify and remove', () => {
    let p = new PendingModifStorer();

    p.modifyNode({ id : 2, type : "md", data : "foo", tags: "", class : "sub" })
    p.removeNode(2);

    let expected = {
        nodes : { add : [], remove : [2], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('modify two times', () => {
    let p = new PendingModifStorer();

    p.modifyNode({ id : 2, type : "md", data : "foo", tags: "", class : "sub" })
    p.modifyNode({ id : 2, type : "md", data : "foo", tags: "", class : "main" })

    let expected = {
        nodes : { add : [], remove : [], modify : [{ id : 2, type : "md", data : "foo", tags: "", class : "main"} ]},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});
