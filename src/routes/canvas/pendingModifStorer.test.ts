import {expect, test} from "vitest";
import {PendingModifStorer } from "./pendingModifStorer"

/** A style that only its background tells from the others. */
const styled = (background : string) => ({background, color : "#000000", borderColor : "#ff0000", borderWidth : 5, borderRadius : 20, position : 0});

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

test('Node - removing an added node keeps the ones added after it', () => {
    let p = new PendingModifStorer();

    p.addNode(2);
    p.addNode(3);
    p.addNode(4);
    p.removeNode(2);

    expect(p.getPendingModification().nodes).toEqual({ add : [3, 4], remove : [], modify : []});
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

    p.modifyNode({ id : 2, type : "md", data : "foo", lvl: 3, class : "sub" })

    let expected = {
        nodes : { add : [], remove : [], modify : [{ id : 2, type : "md", data : "foo", lvl: 3, class : "sub"} ]},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Node - add and modify', () => {
    let p = new PendingModifStorer();

    p.addNode(2);
    p.modifyNode({ id : 2, type : "md", data : "foo", lvl: 3, class : "sub" })

    let expected = {
        nodes : { add : [2], remove : [], modify : [{ id : 2, type : "md", data : "foo", lvl: 3, class : "sub"} ]},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Node - modify and remove', () => {
    let p = new PendingModifStorer();

    p.modifyNode({ id : 2, type : "md", data : "foo", lvl: 3, class : "sub" })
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

    p.modifyNode({ id : 2, type : "md", data : "foo", lvl: 3, class : "sub" })
    p.modifyNode({ id : 2, type : "md", data : "foo", lvl: 3, class : "main" })

    let expected = {
        nodes : { add : [], remove : [], modify : [{ id : 2, type : "md", data : "foo", lvl: 3, class : "main"} ]},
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

    p.modifyClass("main", {name : "main", ...styled("#ffffffff")});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "main", ...styled("#ffffffff")}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - rename', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "mainSecond", ...styled("#ffffffff")});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "mainSecond", ...styled("#ffffffff")}]}
    };
});

test('Class - rename two times', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "mainSecond", ...styled("#ffffffff")});
    p.modifyClass("mainSecond", {name : "mainThird", ...styled("#ffffffff")});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "mainThird", ...styled("#ffffffff")}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - rename cycle', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "mainSecond", ...styled("#ffffffff")});
    p.modifyClass("mainSecond", {name : "mainThird", ...styled("#ffffffff")});
    p.modifyClass("mainThird", {name : "main", ...styled("#ffffffff")});
    p.modifyClass("main", {name : "mainFourth", ...styled("#ffffffff")});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "mainFourth", ...styled("#ffffffff")}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});


test('Class - modify same two times', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "main", ...styled("#ffffffff")});
    p.modifyClass("main", {name : "main", ...styled("#ff000080")});

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : [], modify : [{formerName : "main", name : "main", ...styled("#ff000080")}]}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('Class - modify remove same', () => {
    let p = new PendingModifStorer();

    p.modifyClass("main", {name : "main", ...styled("#ffffffff")});
    p.removeClass("main");

    let expected = {
        nodes : { add : [], remove : [], modify : []},
        links : { add : [], remove : [], modify : []},
        classes : { add : [], remove : ["main"], modify : []}
    };

    expect(p.getPendingModification()).toEqual(expected);
});

test('restore puts unsaved changes back, before the newer ones', () => {
    let p = new PendingModifStorer();
    const node = (id : number, data : string) => ({ id, type : "text", data, lvl : 1, class : "default" }) as any;

    p.addNode(1);
    p.addNode(2);
    p.modifyNode(node(1, "old"));
    p.modifyNode(node(5, "kept"));
    p.addLink(1, 2);
    p.removeLink(3, 4);
    const unsaved = p.take();
    expect(p.count).toBe(0);

    p.modifyNode(node(1, "new"));
    p.removeNode(2);
    p.removeLink(1, 2);
    p.addLink(3, 4);
    p.addLink(1, 5);
    p.restore(unsaved);

    const restored = p.getPendingModification();
    expect(restored.nodes).toEqual({ add : [1], remove : [], modify : [node(1, "new"), node(5, "kept")] });
    expect(restored.links).toEqual({ add : ["1,5"], remove : [], modify : [] });
});

test('Class - swap names', () => {
    let p = new PendingModifStorer();
    const A = {background : "#ffffffff", color : "#000000", borderColor : "#ff0000", borderWidth : 5, borderRadius : 20, position : 0}, B = {...A, borderWidth : 9};

    p.modifyClass("a", {name : "temporary", ...A});
    p.modifyClass("b", {name : "a", ...B});
    p.modifyClass("temporary", {name : "b", ...A});

    expect(p.getPendingModification().classes.modify).toEqual([
        {formerName : "a", name : "b", ...A},
        {formerName : "b", name : "a", ...B},
    ]);
});

test('Class - a deleted class is known by its first name, a created one leaves nothing', () => {
    let p = new PendingModifStorer();

    p.modifyClass("a", {name : "b", ...styled("#ffffffff")});
    p.createClass({name : "a", ...styled("#ffffffff")});
    p.modifyClass("a", {name : "c", ...styled("#ffffffff")});
    p.removeClass("c");
    p.removeClass("b");

    expect((p.getPendingModification() as any).classes).toEqual({ add : [], remove : ["a"], modify : [] });
});

test('Class - restore keeps the unsaved names apart from the newer ones', () => {
    let p = new PendingModifStorer();
    const [A, B] = [styled("#aaaaaaff"), styled("#bbbbbbff")];

    p.modifyClass("a", {name : "b", ...A});
    p.createClass({name : "a", ...B});
    const unsaved = p.take();
    p.modifyClass("a", {name : "temporary", ...B});
    p.modifyClass("b", {name : "a", ...A});
    p.modifyClass("temporary", {name : "b", ...B});
    p.restore(unsaved);

    const { add, modify } = (p.getPendingModification() as any).classes;
    expect(modify).toEqual([{formerName : "a", name : "a", ...A}, {formerName : add[0], name : "b", ...B}]);
});

test('undoing a deletion before or after it is saved', () => {
    let p = new PendingModifStorer();
    const changed : any[] = [];
    p.onChange = (kind, key) => changed.push([kind, key]);
    const node = { id : 5, type : "text", data : "back", lvl : 1, class : "default" } as const;

    p.removeNode(5);
    const unsaved = p.take();
    p.addNode(5);
    p.modifyNode(node);
    expect(p.getPendingModification()).toMatchObject({ nodes : { add : [5], remove : [], modify : [node] } });
    p.restore(unsaved);
    expect(p.getPendingModification()).toMatchObject({ nodes : { add : [], remove : [], modify : [node] } });
    expect(changed).toEqual([["nodes", 5], ["nodes", 5], ["nodes", 5]]); // not told again by restore
});
