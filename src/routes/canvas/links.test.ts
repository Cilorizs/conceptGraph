import {expect, test} from "vitest";
import { getLinkPosition, getAllLinksIndexOfNode, getAllLinksOfNode } from "./links";

test("linkExist", () => {
    let links = [
        { source : {id : 1} , target : {id : 2} , type : "", data : ""},
        { source : {id : 3} , target : {id : 2} , type : "", data : ""},
        { source : {id : 4} , target : {id : 3} , type : "", data : ""},
    ];

    expect(getLinkPosition(links, 1, 2), 0);
    expect(getLinkPosition(links, 2, 3), 1);
    expect(getLinkPosition(links, 1, 6), -1);
});

test("getAllLinksIndexOfNode", () => {
    let links = [
        { source : {id : 1} , target : {id : 2} , type : "", data : ""},
        { source : {id : 3} , target : {id : 2} , type : "", data : ""},
        { source : {id : 4} , target : {id : 3} , type : "", data : ""},
    ];

    expect(getAllLinksIndexOfNode(links, 2), [0, 1]);
});

test("getAllLinksOfNode", () => {
    let links = [
        { source : {id : 1} , target : {id : 2} , type : "", data : ""},
        { source : {id : 3} , target : {id : 2} , type : "", data : ""},
        { source : {id : 4} , target : {id : 3} , type : "", data : ""},
    ];

    expect(getAllLinksOfNode(links, 2), [
        { source : {id : 1} , target : {id : 2} , type : "", data : ""},
        { source : {id : 3} , target : {id : 2} , type : "", data : ""}
    ]);
});
