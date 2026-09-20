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

test('add link', () => {
    let p = new PendingModifStorer();

    p.addLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : ["1,3"], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add link', () => {
    let p = new PendingModifStorer();

    p.removeLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : ["1,3"], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add remove link', () => {
    let p = new PendingModifStorer();

    p.addLink(1, 3);
    p.removeLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('add remove and add same link', () => {
    let p = new PendingModifStorer();

    p.addLink(1, 3);
    p.removeLink(1, 3);
    p.addLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : ["1,3"], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('modify link', () => {
    let p = new PendingModifStorer();

    p.modifyLink({source : 1, target : 3, type : "text", data : "---"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : [{source : 1, target : 3, type : "text", data : "---"}]},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('modify same link two times', () => {
    let p = new PendingModifStorer();

    p.modifyLink({source : 1, target : 3, type : "text", data : "---"});
    p.modifyLink({source : 1, target : 3, type : "text", data : "foo"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : [{source : 1, target : 3, type : "text", data : "foo"}]},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('modify remove same link', () => {
    let p = new PendingModifStorer();

    p.modifyLink({source : 1, target : 3, type : "text", data : "---"});
    p.removeLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : ["1,3"], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});
