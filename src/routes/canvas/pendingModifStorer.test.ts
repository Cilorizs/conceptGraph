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

test('Node - add', () => {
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

test('Node - add and remove different', () => {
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

test('Node - add and remove same', () => {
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

test('Node - modify', () => {
    let p = new PendingModifStorer();

    p.modifyNode({ id : 2, type : "md", data : "foo", tags: "", class : "sub" })

    let expected = {
        nodes : { add : [], remove : [], modify : [{ id : 2, type : "md", data : "foo", tags: "", class : "sub"} ]},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Node - add and modify', () => {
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

test('Node - modify and remove', () => {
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

test('Node - modify same times', () => {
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

test('Link - add', () => {
    let p = new PendingModifStorer();

    p.addLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : ["1,3"], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Link - remove', () => {
    let p = new PendingModifStorer();

    p.removeLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : ["1,3"], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Link - add remove', () => {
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

test('Link - remove add', () => {
    let p = new PendingModifStorer();

    p.removeLink(1, 3);
    p.addLink(1, 3);

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});


test('Link - add remove and add same', () => {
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

test('Link - modify', () => {
    let p = new PendingModifStorer();

    p.modifyLink({source : 1, target : 3, type : "text", data : "---"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : [{source : 1, target : 3, type : "text", data : "---"}]},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Link - modify same two times', () => {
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

test('Link - modify remove same', () => {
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

test('Class - add', () => {
    let p = new PendingModifStorer();

    p.addClass("main");

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : ["main"], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - remove', () => {
    let p = new PendingModifStorer();

    p.removeClass("main");

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : ["main"], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - add remove', () => {
    let p = new PendingModifStorer();

    p.addClass("main");
    p.removeClass("main");

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - add remove and add same', () => {
    let p = new PendingModifStorer();

    p.addClass("main");
    p.removeClass("main");
    p.addClass("main");

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : ["main"], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - modify', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "main", lvl : 2, style : "border : 1px solid black"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "main", lvl : 2, style : "border : 1px solid black"}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - rename', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "mainSecond", lvl : 2, style : "border : 1px solid black"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "mainSecond", lvl : 2, style : "border : 1px solid black"}]}
    };

test('Class - rename two times', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "mainSecond", lvl : 2, style : "border : 1px solid black"});
    p.modifyClass("mainSecond", {name : "mainThird", lvl : 2, style : "border : 1px solid black"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "mainSecond", lvl : 2, style : "border : 1px solid black"}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - rename cycle', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "mainSecond", lvl : 2, style : "border : 1px solid black"});
    p.modifyClass("mainSecond", {name : "mainThird", lvl : 2, style : "border : 1px solid black"});
    p.modifyClass("mainThird", {name : "main", lvl : 2, style : "border : 1px solid black"});
    p.modifyClass("main", {name : "mainFourth", lvl : 2, style : "border : 1px solid black"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "mainFourth", lvl : 2, style : "border : 1px solid black"}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});


test('Class - modify same two times', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "main", lvl : 2, style : "border : 1px solid black"});
    p.modifyClass("main", {name : "main", lvl : 3, style : "border : 1px solid black"});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "main", lvl : 3, style : "border : 1px solid black"}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - modify remove same', () => {
    let p = new PendingModifStorer();

    p.modifyClass({name : "main", lvl : 3, style : "border : 1px solid black"});
    p.removeClass("main");

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : ["main"], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});
